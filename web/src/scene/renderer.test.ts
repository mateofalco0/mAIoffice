import { describe, expect, it } from "vitest";
import type { AgentStatus } from "../protocol/messages";
import { COLORS } from "./colors";
import { SCENE_HEIGHT, SCENE_WIDTH, BOSS_DESK } from "./layout";
import { RecordingDrawing, type Call } from "./recording-drawing";
import { renderScene } from "./renderer";
import { advance, emptyScene, settle, syncScene, type Scene } from "./scene";
import { EXCLAMATION, characterSprite } from "./sprites";

function draw(scene: Scene, statuses: Record<string, AgentStatus>, timeMs = 0): Call[] {
  const drawing = new RecordingDrawing();
  renderScene(drawing, scene, new Map(Object.entries(statuses)), timeMs);
  return drawing.calls;
}

function seated(...ids: string[]): Scene {
  return settle(syncScene(emptyScene(), ids));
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
    const names = draw(seated("chelo", "mailer"), {}).flatMap((call) =>
      call.kind === "text" ? [call.text] : [],
    );

    expect(names).toEqual(["chelo", "mailer"]);
  });

  it("puts a plate behind each name so it can be read against the carpet", () => {
    const calls = draw(seated("mailer"), {});

    const text = calls.findIndex((call) => call.kind === "text");
    const plate = calls[text - 1];

    expect(plate?.kind === "rect" && plate.color === COLORS.namePlate).toBe(true);
  });

  it("makes the plate wider for a longer name", () => {
    const plateWidth = (id: string): number => {
      const plate = draw(seated(id), {}).find((call) => call.kind === "rect" && call.color === COLORS.namePlate);
      return plate?.kind === "rect" ? plate.width : 0;
    };

    expect(plateWidth("abcdefgh")).toBeGreaterThan(plateWidth("abc"));
  });

  it("has a door to come in by", () => {
    expect(colorsUsed(draw(emptyScene(), {})).has(COLORS.doorLeaf)).toBe(true);
  });

  it("shortens a name too long for its desk", () => {
    const [name] = draw(seated("a-very-long-agent-name"), {}).flatMap((call) =>
      call.kind === "text" ? [call.text] : [],
    );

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
    const sitting = settle(syncScene(emptyScene(), ["sitting"]));
    const scene = advance(syncScene(sitting, ["sitting", "walking"]), 100);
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
    const entering = syncScene(emptyScene(), ["mailer"]);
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
});
