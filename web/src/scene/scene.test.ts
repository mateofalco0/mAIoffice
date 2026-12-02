import { describe, expect, it } from "vitest";
import { BOSS_DESK, DOOR, deskPosition, STROLL_POINTS, restPlace, routeToBossSeat, routeToSeat, seatFor, sectorAt } from "./layout";
import {
  REST_TURN_MS,
  advance,
  characterAt,
  emptyScene,
  isMoving,
  settle,
  syncScene,
  type Character,
  type Scene,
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
    const crowd = Array.from({ length: 6 }, (_, index) => agent(`agent-${String(index)}`, 1));

    const scene = syncScene(emptyScene(), crowd);

    expect(only(scene.characters, "agent-5").desk).toEqual(deskPosition(1, 0));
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
      spot: null,
      leg: 0,
      hurrying: false,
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
      spot: null,
      leg: 0,
      hurrying: false,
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

describe("having nothing to do", () => {
  const free = (id: string, sector = 0): SceneAgent => ({ id, sector, resting: true });
  const atDesks = (...list: SceneAgent[]) => settle(syncScene(emptyScene(), list));
  const spots = (scene: Scene) => scene.characters.map((c) => c.spot);

  function after(scene: Scene, seconds: number): Scene {
    let current = scene;
    for (let second = 0; second < seconds; second += 1) current = advance(current, 1000);
    return current;
  }

  it("takes an agent from its desk to the ping pong table at once", () => {
    const scene = syncScene(atDesks(agent("a", 2)), [free("a", 2)]);

    const walker = only(scene.characters, "a");
    expect(walker.spot).toBe(0);
    expect(walker.route.at(-1)).toEqual({ x: restPlace(0).x, y: restPlace(0).y });
    expect(isMoving(walker)).toBe(true);
  });

  it("takes a newcomer from the door straight there, without sitting down first", () => {
    const newcomer = only(syncScene(emptyScene(), [free("a")]).characters, "a");

    expect(newcomer.route.at(-1)).toEqual({ x: restPlace(0).x, y: restPlace(0).y });
    expect(newcomer.route).not.toContainEqual(seatFor(deskPosition(0, 0)));
  });

  it("gets there walking, and keeps its desk", () => {
    const there = only(after(syncScene(atDesks(agent("a")), [free("a")]), 14).characters, "a");

    expect([there.x, there.y]).toEqual([restPlace(0).x, restPlace(0).y]);
    expect(isMoving(there)).toBe(false);
    expect(there.desk).toEqual(deskPosition(0, 0));
  });

  it("gives each one a place of its own, and a freed one to the next", () => {
    const three = syncScene(atDesks(agent("a"), agent("b"), agent("c")), [free("a"), free("b"), free("c")]);
    expect(spots(three)).toEqual([0, 1, 2]);

    const back = syncScene(three, [free("a"), agent("b"), free("c")]);
    expect(spots(syncScene(back, [free("a"), free("b"), free("c")]))).toEqual([0, 1, 2]);
  });

  it("does not disturb anyone while nothing changes", () => {
    const away = syncScene(atDesks(agent("a")), [free("a")]);

    expect(syncScene(away, [free("a")])).toBe(away);
  });

  it("runs back to its desk and stays there as soon as it has work", () => {
    const away = settle(syncScene(atDesks(agent("a")), [free("a")]));

    const called = syncScene(away, [agent("a")]);
    const start = only(called.characters, "a");
    expect(start.spot).toBeNull();
    expect(start.route.at(-1)).toEqual(seatFor(deskPosition(0, 0)));
    const running = only(advance(advance(called, 0), 100).characters, "a");
    expect(Math.hypot(running.x - start.x, running.y - start.y)).toBeCloseTo(15, 0);

    const home = only(after(called, 60).characters, "a");
    expect([home.x, home.y]).toEqual([seatFor(home.desk).x, seatFor(home.desk).y]);
    expect(isMoving(home)).toBe(false);
    expect(home.hurrying).toBe(false);
  });

  it("turns around where it is when work arrives on the way out", () => {
    const leaving = after(syncScene(atDesks(agent("a")), [free("a")]), 2);
    const walker = only(leaving.characters, "a");
    const seat = seatFor(deskPosition(0, 0));

    const turned = only(syncScene(leaving, [agent("a")]).characters, "a");

    const way = [walker, ...turned.route];
    const length = way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - (way[i]?.x ?? 0), p.y - (way[i]?.y ?? 0)), 0);
    expect(turned.route.at(-1)).toEqual(seat);
    // Two seconds of walking out is a hundred pixels, so that is all there is to walk back.
    expect(length).toBeCloseTo(100, 0);
  });

  it("keeps whoever is on a walk walking, slowly", () => {
    let scene = after(syncScene(atDesks(agent("a"), agent("b"), agent("c")), [free("a"), free("b"), free("c")]), 1);

    for (let second = 1; second < REST_TURN_MS / 1000 - 1; second += 1) {
      const before = scene.characters.find((c) => c.spot === 2);
      scene = advance(scene, 1000);
      const now = scene.characters.find((c) => c.spot === 2);
      expect(now !== undefined && isMoving(now)).toBe(true);
      expect(Math.hypot((now?.x ?? 0) - (before?.x ?? 0), (now?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(45.001);
    }
  });

  it("goes on to the next point of the walk when it reaches one", () => {
    const standing = settle(syncScene(atDesks(agent("a"), agent("b"), agent("c")), [free("a"), free("b"), free("c")]));
    const first = only(standing.characters, "c").leg;

    const walking = only(advance(standing, 10).characters, "c");

    expect(walking.leg).toBe((first + 1) % STROLL_POINTS.length);
    expect(walking.route.at(-1)).toEqual(STROLL_POINTS[walking.leg]);
  });

  it("changes who plays, who swims and who walks every little while", () => {
    const three = syncScene(atDesks(agent("a"), agent("b"), agent("c")), [free("a"), free("b"), free("c")]);

    expect(REST_TURN_MS).toBe(20_000);
    expect(spots(advance(three, REST_TURN_MS - 1))).toEqual([0, 1, 2]);
    const turned = advance(advance(three, REST_TURN_MS - 1), 1);
    expect(spots(turned)).toEqual([3, 0, 1]);
    expect(spots(advance(turned, REST_TURN_MS))).toEqual([2, 3, 0]);
  });

  it("takes even a single free agent from the table to the pool, for a walk and back", () => {
    let scene = syncScene(atDesks(agent("a")), [free("a")]);
    const seen: string[] = [];

    for (let turn = 0; turn < 4; turn += 1) {
      seen.push(restPlace(only(scene.characters, "a").spot ?? -1).activity);
      scene = advance(scene, REST_TURN_MS);
    }

    expect(seen).toEqual(["pingpong", "pool", "stroll", "pingpong"]);
    expect(only(scene.characters, "a").spot).toBe(0);
  });

  it("closes up the places left empty before changing them", () => {
    const six = ["a", "b", "c", "d", "e", "f"];
    const all = syncScene(atDesks(...six.map((id) => agent(id))), six.map((id) => free(id)));
    const lastTwo = syncScene(all, six.map((id) => (id === "e" || id === "f" ? free(id) : agent(id))));

    expect(spots(advance(lastTwo, REST_TURN_MS)).slice(4)).toEqual([3, 0]);
  });

  it("gets whoever goes for a walk into an office before it is time to change", () => {
    let scene = syncScene(atDesks(agent("a", 3)), [free("a", 3)]);
    // The table first, then the pool, then the walk.
    scene = advance(advance(scene, REST_TURN_MS), REST_TURN_MS);
    expect(restPlace(only(scene.characters, "a").spot ?? -1).activity).toBe("stroll");
    const visited = new Set<number | null>();

    for (let second = 1; second < REST_TURN_MS / 1000; second += 1) {
      scene = advance(scene, 1000);
      visited.add(sectorAt(only(scene.characters, "a")));
    }

    expect([...visited].some((sector) => sector !== null)).toBe(true);
  });

  it("never sends chelo away", () => {
    const scene = syncScene(atDesks(agent("chelo")), [free("chelo")]);

    expect(only(scene.characters, "chelo").spot).toBeNull();
  });

  it("puts everyone straight in their place for people who asked for less motion", () => {
    const scene = settle(syncScene(atDesks(agent("a"), agent("b"), agent("c")), [free("a"), free("b"), free("c")]));

    const walker = only(scene.characters, "c");
    expect([only(scene.characters, "a").x, only(scene.characters, "a").y]).toEqual([restPlace(0).x, restPlace(0).y]);
    expect({ x: walker.x, y: walker.y }).toEqual(STROLL_POINTS[walker.leg]);
    expect(scene.characters.some(isMoving)).toBe(false);
  });
});

describe("picking up a character", () => {
  const scene = settle(syncScene(emptyScene(), [agent("chelo"), agent("a", 1)]));

  it("finds the agent under the pointer, by its body or by its desk", () => {
    const desk = deskPosition(1, 0);

    expect(characterAt(scene, seatFor(desk))?.id).toBe("a");
    expect(characterAt(scene, { x: desk.x + 1, y: desk.y + 20 })?.id).toBe("a");
  });

  it("finds an agent where it rests", () => {
    const away = settle(syncScene(scene, [agent("chelo"), { id: "a", sector: 1, resting: true }]));

    expect(characterAt(away, { x: restPlace(0).x + 2, y: restPlace(0).y + 2 })?.id).toBe("a");
  });

  it("finds nobody on empty floor, and never picks up chelo", () => {
    expect(characterAt(scene, { x: 100, y: 180 })).toBeNull();
    expect(characterAt(scene, seatFor(BOSS_DESK))).toBeNull();
  });
});
