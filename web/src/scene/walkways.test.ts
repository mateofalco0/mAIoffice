import { describe, expect, it } from "vitest";
import {
  BOSS_DESK,
  DESKS_PER_ROOM,
  DESK_HEIGHT,
  DESK_WIDTH,
  DOOR,
  REST_PLACES,
  STROLL_POINTS,
  deskPosition,
  doorwayOf,
  restPlace,
  roomOf,
  seatFor,
  type Point,
} from "./layout";
import { routeFrom } from "./walkways";

const SECTORS = [0, 1, 2, 3] as const;
const SEATS = SECTORS.flatMap((sector) =>
  Array.from({ length: DESKS_PER_ROOM }, (_, slot) => ({ sector, seat: seatFor(deskPosition(sector, slot)) })),
);
const AWAY: readonly Point[] = [
  ...Array.from({ length: REST_PLACES }, (_, index) => restPlace(index)).filter((place) => place.activity !== "stroll"),
  ...STROLL_POINTS,
];

function steps(from: Point, route: readonly Point[]): [Point, Point][] {
  return route.map((point, index) => [index === 0 ? from : (route[index - 1] ?? from), point]);
}

function insideRoom(point: Point, sector: number): boolean {
  const room = roomOf(sector);
  return point.x > room.x && point.x < room.x + room.width && point.y > room.y && point.y < room.y + room.height;
}

function length(from: Point, route: readonly Point[]): number {
  return steps(from, route).reduce((total, [a, b]) => total + Math.hypot(b.x - a.x, b.y - a.y), 0);
}

describe("walking the office", () => {
  it("reaches every place from every seat, in straight stretches", () => {
    for (const { seat } of SEATS) {
      for (const to of AWAY) {
        const route = routeFrom(seat, to);

        expect(route.at(-1)).toEqual({ x: to.x, y: to.y });
        for (const [a, b] of steps(seat, route)) expect(a.x === b.x || a.y === b.y).toBe(true);
      }
    }
  });

  it("only goes in and out of a room through its doorway", () => {
    for (const { sector, seat } of SEATS) {
      for (const to of AWAY) {
        for (const [a, b] of steps(seat, routeFrom(seat, to))) {
          if (insideRoom(a, sector) !== insideRoom(b, sector)) {
            expect([a.y, b.y]).toEqual([doorwayOf(sector).y, doorwayOf(sector).y]);
          }
        }
      }
    }
  });

  it("never walks through chelo's desk", () => {
    for (const from of AWAY) {
      for (const to of AWAY) {
        for (const [a, b] of steps(from, routeFrom(from, to))) {
          const crosses =
            Math.max(a.x, b.x) > BOSS_DESK.x &&
            Math.min(a.x, b.x) < BOSS_DESK.x + DESK_WIDTH &&
            Math.max(a.y, b.y) > BOSS_DESK.y - 18 &&
            Math.min(a.y, b.y) < BOSS_DESK.y + DESK_HEIGHT;
          expect(crosses).toBe(false);
        }
      }
    }
  });

  it("sets off from the middle of a stretch toward whichever end is shorter", () => {
    const halfway = { x: 200, y: 150 };

    // The hall is just below, and the lobby's top just above.
    expect(routeFrom(halfway, { x: 24, y: 164 })[0]?.y).toBe(164);
    expect(routeFrom(halfway, { x: 280, y: 60 })[0]?.y).toBe(93);
  });

  it("takes the shortest way", () => {
    const [left, right] = [restPlace(0), restPlace(1)];

    expect(length(left, routeFrom(left, right))).toBeCloseTo(32 + (right.x - left.x) + 32, 0);
  });

  it("goes nowhere when it is already there", () => {
    expect(routeFrom(DOOR, DOOR)).toEqual([{ x: DOOR.x, y: DOOR.y }]);
  });

  it("refuses to start from a place no walkway goes through", () => {
    expect(() => routeFrom({ x: 100, y: 100 }, DOOR)).toThrow(/walkway/);
  });
});
