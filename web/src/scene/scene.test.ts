import { describe, expect, it } from "vitest";
import { BOSS_DESK, DOOR, deskPosition, routeToBossSeat, routeToSeat, seatFor } from "./layout";
import {
  advance,
  emptyScene,
  isMoving,
  settle,
  syncScene,
  type Character,
  type SceneAgent,
} from "./scene";

function agent(id: string, sector = 0): SceneAgent {
  return { id, sector };
}

function only(characters: readonly Character[], id: string): Character {
  const found = characters.find((character) => character.id === id);
  if (found === undefined) throw new Error(`${id} is not in the scene`);
  return found;
}

describe("the scene", () => {
  it("starts empty", () => {
    expect(emptyScene().characters).toEqual([]);
  });

  it("lets an agent in through the door with a route to its desk in its own room", () => {
    const scene = syncScene(emptyScene(), [agent("mailer", 2)]);

    const mailer = only(scene.characters, "mailer");

    expect([mailer.x, mailer.y]).toEqual([DOOR.x, DOOR.y]);
    expect(mailer.sector).toBe(2);
    expect(mailer.desk).toEqual(deskPosition(2, 0));
    expect(mailer.route).toEqual(routeToSeat(2, deskPosition(2, 0)));
    expect(isMoving(mailer)).toBe(true);
  });

  it("gives chelo the desk in the middle, whatever order agents arrive in", () => {
    const scene = syncScene(emptyScene(), [agent("mailer"), agent("chelo")]);

    const chelo = only(scene.characters, "chelo");

    expect(chelo.desk).toEqual(BOSS_DESK);
    expect(chelo.route).toEqual(routeToBossSeat());
    expect(only(scene.characters, "mailer").desk).toEqual(deskPosition(0, 0));
  });

  it("gives every room its own desks", () => {
    const scene = syncScene(emptyScene(), [agent("a", 0), agent("b", 3), agent("c", 0)]);

    expect(only(scene.characters, "a").desk).toEqual(deskPosition(0, 0));
    expect(only(scene.characters, "c").desk).toEqual(deskPosition(0, 1));
    expect(only(scene.characters, "b").desk).toEqual(deskPosition(3, 0));
  });

  it("sends away an agent that is no longer in the list, and leaves the others where they are", () => {
    const before = syncScene(emptyScene(), [agent("chelo"), agent("a"), agent("b")]);

    const after = syncScene(before, [agent("chelo"), agent("b")]);

    expect(after.characters.map((character) => character.id)).toEqual(["chelo", "b"]);
    expect(only(after.characters, "b")).toBe(only(before.characters, "b"));
  });

  it("gives the next agent of that room the desk that was left empty", () => {
    const before = syncScene(emptyScene(), [agent("a"), agent("b"), agent("c")]);

    const after = syncScene(syncScene(before, [agent("a"), agent("c")]), [
      agent("a"),
      agent("c"),
      agent("d"),
    ]);

    expect(only(after.characters, "d").desk).toEqual(deskPosition(0, 1));
  });

  it("shares desks once every desk of a room is taken", () => {
    const crowd = Array.from({ length: 5 }, (_, index) => agent(`agent-${String(index)}`, 1));

    const scene = syncScene(emptyScene(), crowd);

    expect(only(scene.characters, "agent-4").desk).toEqual(deskPosition(1, 0));
  });

  it("moves an agent to its new room when its sector changes", () => {
    const before = syncScene(emptyScene(), [agent("mailer", 0)]);

    const after = syncScene(before, [agent("mailer", 3)]);

    const mailer = only(after.characters, "mailer");
    expect(mailer.sector).toBe(3);
    expect(mailer.desk).toEqual(deskPosition(3, 0));
    expect(after.characters).toHaveLength(1);
  });

  it("does not move an agent that is already in the room", () => {
    const first = syncScene(emptyScene(), [agent("mailer")]);
    const moved = advance(first, 500);

    expect(syncScene(moved, [agent("mailer")])).toBe(moved);
  });

  it("walks toward the next point of the route at a steady pace", () => {
    const scene = syncScene(emptyScene(), [agent("mailer")]);
    const start = only(scene.characters, "mailer");

    // The first stretch from the door is shorter than a second of walking, so this stays within it.
    const walked = only(advance(scene, 400).characters, "mailer");

    expect(Math.hypot(walked.x - start.x, walked.y - start.y)).toBeCloseTo(20, 0);
  });

  it("drops a point of the route when it gets there and faces where it is going", () => {
    let scene = syncScene(emptyScene(), [agent("mailer", 1)]);
    const before = only(scene.characters, "mailer").route.length;

    for (let step = 0; step < 3; step += 1) scene = advance(scene, 1000);
    const mailer = only(scene.characters, "mailer");

    expect(mailer.route.length).toBeLessThan(before);
    expect(mailer.facing).toBe("right");
  });

  it("turns around when it walks to the left", () => {
    const left: Character = {
      id: "x",
      sector: 0,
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
      sector: 0,
      desk: BOSS_DESK,
      x: 100,
      y: 100,
      route: [{ x: 100, y: 10 }],
      facing: "left",
    };

    expect(only(advance({ characters: [up] }, 100).characters, "x").facing).toBe("left");
  });

  it("ends up sitting at its seat, no longer moving", () => {
    let scene = syncScene(emptyScene(), [agent("mailer", 3)]);

    for (let step = 0; step < 80; step += 1) scene = advance(scene, 1000);
    const mailer = only(scene.characters, "mailer");

    const seat = seatFor(deskPosition(3, 0));
    expect([mailer.x, mailer.y]).toEqual([seat.x, seat.y]);
    expect(isMoving(mailer)).toBe(false);
  });

  it("can put everyone at their desks at once, for people who asked for less motion", () => {
    const scene = settle(syncScene(emptyScene(), [agent("chelo"), agent("mailer", 2)]));

    expect(scene.characters.every((character) => !isMoving(character))).toBe(true);
    expect(only(scene.characters, "chelo").x).toBe(seatFor(BOSS_DESK).x);
  });

  it("leaves a character that is already sitting alone when time passes", () => {
    const seated = settle(syncScene(emptyScene(), [agent("mailer")]));

    expect(advance(seated, 1000).characters).toEqual(seated.characters);
  });
});
