import { describe, expect, it } from "vitest";
import type { AgentStatus } from "../protocol/messages";
import { COLORS } from "./colors";
import {
  BOSS_DESK,
  DOORWAY_HALF_GAP,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  WALL_THICKNESS,
  doorwayOf,
  restPlace,
  roomOf,
} from "./layout";
import { RecordingDrawing, type Call } from "./recording-drawing";
import { renderScene } from "./renderer";
import { advance, emptyScene, settle, syncScene, type Scene, type SceneAgent } from "./scene";
import { EXCLAMATION, characterSprite } from "./sprites";

const SIGNS = ["North", "East", "South", "West"] as const;

function draw(scene: Scene, statuses: Record<string, AgentStatus>, timeMs = 0): Call[] {
  const drawing = new RecordingDrawing();
  renderScene(drawing, scene, new Map(Object.entries(statuses)), timeMs, SIGNS);
  return drawing.calls;
}

function agents(...ids: string[]): SceneAgent[] {
  return ids.map((id) => ({ id, sector: 0 }));
}

function seated(...ids: string[]): Scene {
  return settle(syncScene(emptyScene(), agents(...ids)));
}

function textsOnDesks(calls: Call[]): string[] {
  return calls.flatMap((call) => (call.kind === "text" && !SIGNS.some((sign) => sign === call.text) ? [call.text] : []));
}

function colorsUsed(calls: Call[]): Set<string> {
  return new Set(calls.flatMap((call) => (call.kind === "rect" ? [call.color] : [])));
}

describe("renderScene", () => {
  it("starts by laying the carpet over the whole room", () => {
    const [first] = draw(emptyScene(), {});

    expect(first).toEqual({
      kind: "rect",
      color: COLORS.floor,
      x: 0,
      y: 0,
      width: SCENE_WIDTH,
      height: SCENE_HEIGHT,
    });
  });

  it("draws the room even when nobody is in it", () => {
    const colors = colorsUsed(draw(emptyScene(), {}));

    expect(colors.has(COLORS.wall)).toBe(true);
    expect(colors.has(COLORS.window)).toBe(true);
  });

  it("puts a desk in front of every agent", () => {
    const calls = draw(seated("chelo", "mailer"), {});

    const desks = calls.filter((call) => call.kind === "rect" && call.color === COLORS.deskTop);
    expect(desks).toHaveLength(2);
    expect(desks.some((desk) => desk.kind === "rect" && desk.x === BOSS_DESK.x)).toBe(true);
  });

  it("writes each agent's name on its desk", () => {
    expect(textsOnDesks(draw(seated("chelo", "mailer"), {}))).toEqual(["chelo", "mailer"]);
  });

  it("puts a plate behind each name so it can be read against the carpet", () => {
    const calls = draw(seated("mailer"), {});

    const text = calls.findIndex((call) => call.kind === "text" && call.text === "mailer");
    const plate = calls[text - 1];

    expect(plate?.kind === "rect" && plate.color === COLORS.namePlate).toBe(true);
  });

  it("makes the plate wider for a longer name", () => {
    const plateWidth = (id: string): number => {
      // The signs on the rooms come first, and the desk plate is the last one drawn.
      const plate = draw(seated(id), {})
        .filter((call) => call.kind === "rect" && call.color === COLORS.namePlate)
        .at(-1);
      return plate?.kind === "rect" ? plate.width : 0;
    };

    expect(plateWidth("abcdefgh")).toBeGreaterThan(plateWidth("abc"));
  });

  it("has a door to come in by", () => {
    expect(colorsUsed(draw(emptyScene(), {})).has(COLORS.doorLeaf)).toBe(true);
  });

  it("shortens a name too long for its desk", () => {
    const [name] = textsOnDesks(draw(seated("a-very-long-agent-name"), {}));

    expect(name).toBe("a-very-long-…");
  });

  it("lights the screen according to what the agent is doing", () => {
    const working = colorsUsed(draw(seated("mailer"), { mailer: "working" }));
    const waiting = colorsUsed(draw(seated("mailer"), { mailer: "waiting_for_input" }));
    const idle = colorsUsed(draw(seated("mailer"), { mailer: "idle" }));

    expect(working.has(COLORS.screenWorking)).toBe(true);
    expect(waiting.has(COLORS.screenWaiting)).toBe(true);
    expect([idle.has(COLORS.screenWorking), idle.has(COLORS.screenWaiting)]).toEqual([false, false]);
    expect(idle.has(COLORS.screenOff)).toBe(true);
  });

  it("treats an agent it has no status for as idle", () => {
    expect(colorsUsed(draw(seated("mailer"), {})).has(COLORS.screenOff)).toBe(true);
  });

  it("types: the agent's pose changes from one moment to the next while working", () => {
    const sprites = (time: number): unknown[] =>
      draw(seated("mailer"), { mailer: "working" }, time).flatMap((call) =>
        call.kind === "sprite" ? [call.sprite] : [],
      );

    expect(sprites(0)).toEqual([characterSprite("working", 0)]);
    expect(sprites(300)).toEqual([characterSprite("working", 1)]);
  });

  it("shows a bubble with an exclamation mark over someone waiting for the user", () => {
    const calls = draw(seated("mailer"), { mailer: "waiting_for_input" });

    expect(calls.some((call) => call.kind === "sprite" && call.sprite === EXCLAMATION)).toBe(true);
  });

  it("shows no bubble over anyone else", () => {
    const calls = draw(seated("mailer"), { mailer: "working" });

    expect(calls.some((call) => call.kind === "sprite" && call.sprite === EXCLAMATION)).toBe(false);
  });

  it("draws people sitting behind their desks and people walking in front of them", () => {
    const sitting = settle(syncScene(emptyScene(), agents("sitting")));
    const scene = advance(syncScene(sitting, agents("sitting", "walking")), 100);
    const calls = draw(scene, {});
    const same = (call: Call, wanted: readonly string[]): boolean =>
      call.kind === "sprite" && call.sprite.join("") === wanted.join("");

    const isDesk = calls.map((call) => call.kind === "rect" && call.color === COLORS.deskFront);
    const lastDesk = isDesk.lastIndexOf(true);
    const sittingAt = calls.findIndex((call) => same(call, characterSprite("idle", 0)));
    const walkingAt = calls.findIndex((call) => same(call, characterSprite("walking", 0)));

    expect(sittingAt).toBeGreaterThanOrEqual(0);
    expect(sittingAt).toBeLessThan(lastDesk);
    expect(walkingAt).toBeGreaterThan(lastDesk);
  });

  it("turns a character around when it faces left", () => {
    const entering = syncScene(emptyScene(), agents("mailer"));
    const facing = {
      ...entering,
      characters: entering.characters.map((character) => ({ ...character, facing: "left" as const })),
    };

    const sprite = draw(facing, {}).find((call) => call.kind === "sprite");

    expect(sprite?.kind === "sprite" && sprite.flip).toBe(true);
  });

  it("draws the same picture for the same moment", () => {
    const scene = seated("chelo", "mailer");

    expect(draw(scene, { mailer: "working" }, 1234)).toEqual(draw(scene, { mailer: "working" }, 1234));
  });

  describe("the rooms", () => {
    it("gives each room its own floor, so the four corners can be told apart", () => {
      const calls = draw(emptyScene(), {});

      const tints = [0, 1, 2, 3].map((sector) => {
        const room = roomOf(sector);
        const floor = calls.find(
          (call) =>
            call.kind === "rect" &&
            call.x === room.x &&
            call.y === room.y &&
            call.width === room.width &&
            call.height === room.height,
        );
        return floor?.kind === "rect" ? floor.color : null;
      });

      expect(tints.every((tint) => tint !== null)).toBe(true);
      expect(new Set(tints).size).toBe(4);
    });

    it("keeps the pattern on each floor inside its own room", () => {
      const calls = draw(emptyScene(), {});

      for (const sector of [0, 1, 2, 3]) {
        const room = roomOf(sector);
        const tiles = calls.filter((call) => call.kind === "rect" && call.color === COLORS.roomFloorsAlt[sector]);

        expect(tiles.length).toBeGreaterThan(0);
        for (const tile of tiles) {
          if (tile.kind !== "rect") continue;
          expect(tile.x).toBeGreaterThanOrEqual(room.x);
          expect(tile.y).toBeGreaterThanOrEqual(room.y);
          expect(tile.x + tile.width).toBeLessThanOrEqual(room.x + room.width);
          expect(tile.y + tile.height).toBeLessThanOrEqual(room.y + room.height);
        }
      }
    });

    it("walls each room off from the lobby, leaving a doorway to walk through", () => {
      const calls = draw(emptyScene(), {});

      for (const sector of [0, 1, 2, 3]) {
        const room = roomOf(sector);
        const doorway = doorwayOf(sector);
        const wall = calls.filter(
          (call) =>
            call.kind === "rect" &&
            call.color === COLORS.partition &&
            call.width === WALL_THICKNESS &&
            call.x >= doorway.x - WALL_THICKNESS &&
            call.x <= doorway.x &&
            call.y >= room.y &&
            call.y + call.height <= room.y + room.height,
        );

        expect(wall.map((piece) => (piece.kind === "rect" ? [piece.y, piece.y + piece.height] : []))).toEqual([
          [room.y, doorway.y - DOORWAY_HALF_GAP],
          [doorway.y + DOORWAY_HALF_GAP, room.y + room.height],
        ]);
      }
    });

    it("writes the name of each room on a sign inside it", () => {
      const calls = draw(emptyScene(), {});

      for (const [sector, name] of SIGNS.entries()) {
        const room = roomOf(sector);
        const sign = calls.find((call) => call.kind === "text" && call.text === name);

        expect(sign?.kind === "text" && sign.x).toBe(room.x + room.width / 2);
        expect(sign?.kind === "text" && sign.y).toBeGreaterThan(room.y);
        expect(sign?.kind === "text" && sign.y).toBeLessThan(room.y + 20);
      }
    });

    it("puts a plate behind each sign so it can be read against the floor", () => {
      const calls = draw(emptyScene(), {});

      const at = calls.findIndex((call) => call.kind === "text" && call.text === "North");

      const plate = calls[at - 1];
      expect(plate?.kind === "rect" && plate.color === COLORS.namePlate).toBe(true);
    });

    it("draws no sign on a room that has no name yet", () => {
      const drawing = new RecordingDrawing();

      renderScene(drawing, emptyScene(), new Map(), 0, []);

      expect(drawing.calls.some((call) => call.kind === "text")).toBe(false);
    });

    it("draws the door at the bottom of the lobby", () => {
      const door = draw(emptyScene(), {}).find((call) => call.kind === "rect" && call.color === COLORS.doorLeaf);

      expect(door?.kind === "rect" && door.y + door.height).toBe(SCENE_HEIGHT);
    });
  });
});

describe("the place to rest", () => {
  function away(...ids: string[]): Scene {
    return settle(syncScene(seated(...ids), ids.map((id) => ({ id, sector: 0, resting: true }))));
  }

  function rects(calls: Call[], color: string) {
    return calls.flatMap((call) => (call.kind === "rect" && call.color === color ? [call] : []));
  }

  it("has a pool and a ping pong table even when nobody is there", () => {
    const colors = colorsUsed(draw(emptyScene(), {}));

    expect(colors.has(COLORS.water)).toBe(true);
    expect(colors.has(COLORS.pingPongTable)).toBe(true);
  });

  it("shows one player alone without a ball, and a ball once there are two", () => {
    expect(rects(draw(away("a"), {}), COLORS.ball)).toHaveLength(0);
    expect(rects(draw(away("a", "b"), {}), COLORS.ball)).toHaveLength(1);
  });

  it("moves the ball across the table", () => {
    const [early] = rects(draw(away("a", "b"), {}, 100), COLORS.ball);
    const [late] = rects(draw(away("a", "b"), {}, 500), COLORS.ball);
    const [returning] = rects(draw(away("a", "b"), {}, 900), COLORS.ball);

    expect(late?.x).toBeGreaterThan(early?.x ?? 0);
    expect(returning?.x).toBeLessThan(late?.x ?? 0);
  });

  it("keeps the swimmers swimming and the players on their toes", () => {
    const positions = (timeMs: number) =>
      draw(away("a", "b", "c", "d"), {}, timeMs).flatMap((call) =>
        call.kind === "sprite" ? [{ x: call.x, y: call.y }] : [],
      );
    const [still, later] = [positions(0), positions(700)];

    expect(later.filter((point, index) => point.x !== still[index]?.x)).toHaveLength(1);
    expect(later.filter((point, index) => point.y !== still[index]?.y).length).toBeGreaterThanOrEqual(2);
  });

  it("turns a swimmer around for the way back", () => {
    const swimmer = (timeMs: number) =>
      draw(away("a", "b", "c", "d"), {}, timeMs).filter((call) => call.kind === "sprite").map((call) => call.flip);

    expect(swimmer(0)).not.toEqual(swimmer(2000));
  });

  it("gives each player a paddle", () => {
    expect(rects(draw(away("a", "b"), {}), COLORS.paddle)).toHaveLength(2);
  });

  it("covers a swimmer with water from the waist down", () => {
    const calls = draw(away("a", "b", "c", "d"), {});

    const spot = restPlace(3);
    const body = calls.findIndex((call) => call.kind === "sprite" && call.x === spot.x);
    const water = calls.findIndex(
      (call, index) => index > body && call.kind === "rect" && call.color === COLORS.water && call.x < spot.x + 1,
    );
    expect(body).toBeGreaterThan(0);
    expect(water).toBeGreaterThan(body);
  });

  it("draws someone stopped on a walk whole, without a second name", () => {
    const calls = draw(away("a", "b", "c"), {});

    expect(textsOnDesks(calls).filter((text) => text === "c")).toHaveLength(1);
    expect(calls.filter((call) => call.kind === "sprite")).toHaveLength(3);
  });

  it("writes who is resting, cut short in the pool, and keeps the name on the desk", () => {
    const texts = textsOnDesks(draw(away("a", "b", "c", "spec-writer"), {}));

    expect(texts.filter((text) => text === "a")).toHaveLength(2);
    expect(texts).toContain("spec-writer");
    expect(texts).toContain("spec-w…");
  });
});

describe("moving through the pool", () => {
  const IDS = ["a", "b", "c", "d"];
  const away = settle(syncScene(seated(...IDS), IDS.map((id) => ({ id, sector: 0, resting: true }))));

  // The water drawn over a character, right after it, which is what hides its legs.
  function waterOver(scene: Scene, id: string): boolean {
    const target = scene.characters.find((character) => character.id === id);
    const drawing = new RecordingDrawing();
    renderScene(drawing, { characters: target === undefined ? [] : [target] }, new Map(), 0, SIGNS);
    const body = drawing.calls.findIndex((call) => call.kind === "sprite");
    return drawing.calls.slice(body + 1).some((call) => call.kind === "rect" && call.color === COLORS.water);
  }

  it("shows someone leaving the pool as swimming, not walking on the water", () => {
    const called = syncScene(away, IDS.map((id) => ({ id, sector: 0, resting: id !== "d" })));

    expect(called.characters.find((c) => c.id === "d")?.route.length).toBeGreaterThan(0);
    expect(waterOver(called, "d")).toBe(true);
  });

  it("shows someone walking outside the pool on dry land", () => {
    const entering = syncScene(emptyScene(), agents("a"));

    expect(waterOver(entering, "a")).toBe(false);
  });
});

describe("dragging an agent", () => {
  const scene = seated("a", "b");
  const inRoom = (sector: number) => ({ x: roomOf(sector).x + 40, y: roomOf(sector).y + 40 });

  function dragged(point: { x: number; y: number }, id = "a"): Call[] {
    const drawing = new RecordingDrawing();
    renderScene(drawing, scene, new Map(), 0, SIGNS, { id, ...point });
    return drawing.calls;
  }

  it("draws the agent under the pointer, over everything else, and not at its desk", () => {
    const calls = dragged(inRoom(3));

    expect(calls.filter((call) => call.kind === "sprite")).toHaveLength(2);
    expect(calls.at(-1)).toMatchObject({ kind: "sprite", x: inRoom(3).x - 6, y: inRoom(3).y - 9 });
  });

  it("marks the sector it would be dropped in", () => {
    const marks = dragged(inRoom(3)).filter((call) => call.kind === "rect" && call.color === COLORS.dropTarget);

    expect(marks).toHaveLength(4);
  });

  it("marks nothing over its own sector or over the lobby", () => {
    for (const point of [inRoom(0), { x: 240, y: 100 }]) {
      expect(colorsUsed(dragged(point)).has(COLORS.dropTarget)).toBe(false);
    }
  });

  it("ignores an agent that is no longer there", () => {
    const calls = dragged(inRoom(3), "ghost");

    expect(calls.filter((call) => call.kind === "sprite")).toHaveLength(2);
  });
});
