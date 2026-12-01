import { describe, expect, it } from "vitest";
import { BOSS_DESK, DOOR, deskPosition, routeToSeat, seatFor } from "./layout";
import { advance, emptyScene, isMoving, settle, syncScene, type Character } from "./scene";

function only(characters: readonly Character[], id: string): Character {
  const found = characters.find((character) => character.id === id);
  if (found === undefined) throw new Error(`no character ${id}`);
  return found;
}

describe("the scene", () => {
  it("starts empty", () => {
    expect(emptyScene().characters).toEqual([]);
  });

  it("lets an agent in through the door with a route to its desk", () => {
    const scene = syncScene(emptyScene(), ["mailer"]);

    const mailer = only(scene.characters, "mailer");

    expect([mailer.x, mailer.y]).toEqual([DOOR.x, DOOR.y]);
    expect(mailer.route).toEqual(routeToSeat(deskPosition(0)));
    expect(isMoving(mailer)).toBe(true);
  });

  it("gives chelo the desk at the head of the room, whatever order agents arrive in", () => {
    const scene = syncScene(emptyScene(), ["mailer", "chelo"]);

    expect(only(scene.characters, "chelo").desk).toEqual(BOSS_DESK);
    expect(only(scene.characters, "mailer").desk).toEqual(deskPosition(0));
  });

  it("gives the other agents the next free desk in the order they arrive", () => {
    const scene = syncScene(syncScene(emptyScene(), ["a"]), ["a", "b", "c"]);

    expect(scene.characters.map((character) => character.desk)).toEqual([
      deskPosition(0),
      deskPosition(1),
      deskPosition(2),
    ]);
  });

  it("sends away an agent that is no longer in the list, and leaves the others where they are", () => {
    const before = syncScene(emptyScene(), ["chelo", "a", "b"]);

    const after = syncScene(before, ["chelo", "b"]);

    expect(after.characters.map((character) => character.id)).toEqual(["chelo", "b"]);
    expect(only(after.characters, "b")).toBe(only(before.characters, "b"));
  });

  it("gives the next agent the desk that was left empty", () => {
    const before = syncScene(emptyScene(), ["a", "b", "c"]);

    const after = syncScene(syncScene(before, ["a", "c"]), ["a", "c", "d"]);

    expect(only(after.characters, "d").desk).toEqual(deskPosition(1));
  });

  it("shares desks once every one of them is taken", () => {
    const ids = Array.from({ length: 11 }, (_, index) => `agent-${String(index)}`);

    const scene = syncScene(emptyScene(), ids);

    expect(only(scene.characters, "agent-10").desk).toEqual(deskPosition(0));
  });

  it("does not move an agent that is already in the room", () => {
    const first = syncScene(emptyScene(), ["mailer"]);
    const moved = advance(first, 500);

    expect(syncScene(moved, ["mailer"])).toBe(moved);
  });

  it("walks toward the next point of the route at a steady pace", () => {
    const scene = syncScene(emptyScene(), ["mailer"]);
    const start = only(scene.characters, "mailer");

    const walked = only(advance(scene, 1000).characters, "mailer");

    expect(Math.hypot(walked.x - start.x, walked.y - start.y)).toBeCloseTo(50, 0);
  });

  it("drops a point of the route when it gets there and faces where it is going", () => {
    let scene = syncScene(emptyScene(), ["mailer"]);
    const before = only(scene.characters, "mailer").route.length;

    for (let step = 0; step < 6; step += 1) scene = advance(scene, 1000);
    const mailer = only(scene.characters, "mailer");

    expect(mailer.route.length).toBeLessThan(before);
    expect(mailer.facing).toBe("right");
  });

  it("turns around when it walks to the left", () => {
    const left: Character = {
      id: "x",
      desk: BOSS_DESK,
      x: 100,
      y: 100,
      route: [{ x: 10, y: 100 }],
      facing: "right",
    };

    expect(only(advance({ characters: [left] }, 100).characters, "x").facing).toBe("left");
  });

  it("keeps its direction while it walks straight up or down", () => {
    const up: Character = {
      id: "x",
      desk: BOSS_DESK,
      x: 100,
      y: 100,
      route: [{ x: 100, y: 10 }],
      facing: "left",
    };

    expect(only(advance({ characters: [up] }, 100).characters, "x").facing).toBe("left");
  });

  it("ends up sitting at its seat, no longer moving", () => {
    let scene = syncScene(emptyScene(), ["mailer"]);

    for (let step = 0; step < 40; step += 1) scene = advance(scene, 1000);
    const mailer = only(scene.characters, "mailer");

    expect([mailer.x, mailer.y]).toEqual([seatFor(deskPosition(0)).x, seatFor(deskPosition(0)).y]);
    expect(isMoving(mailer)).toBe(false);
  });

  it("can put everyone at their desks at once, for people who asked for less motion", () => {
    const scene = settle(syncScene(emptyScene(), ["chelo", "mailer"]));

    expect(scene.characters.every((character) => !isMoving(character))).toBe(true);
    expect(only(scene.characters, "chelo").x).toBe(seatFor(BOSS_DESK).x);
  });

  it("leaves a character that is already sitting alone when time passes", () => {
    const seated = settle(syncScene(emptyScene(), ["mailer"]));

    expect(advance(seated, 1000).characters).toEqual(seated.characters);
  });
});
