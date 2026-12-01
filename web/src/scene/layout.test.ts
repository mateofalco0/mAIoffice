import { describe, expect, it } from "vitest";
import {
  BOSS_DESK,
  DESKS_PER_ROOM,
  DESK_HEIGHT,
  DESK_WIDTH,
  DOOR,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  WALL_HEIGHT,
  deskPosition,
  doorwayOf,
  roomOf,
  routeToBossSeat,
  routeToSeat,
  seatFor,
  type Point,
} from "./layout";

const SECTORS = [0, 1, 2, 3] as const;
const SLOTS = Array.from({ length: DESKS_PER_ROOM }, (_, slot) => slot);

function inside(point: Point, desk: Point): boolean {
  return (
    point.x >= desk.x &&
    point.x <= desk.x + DESK_WIDTH &&
    point.y >= desk.y - 9 &&
    point.y <= desk.y + DESK_HEIGHT
  );
}

describe("the office rooms", () => {
  it("has one room in each corner, under the top wall", () => {
    expect(roomOf(0)).toMatchObject({ x: 0, y: WALL_HEIGHT });
    expect(roomOf(1).x + roomOf(1).width).toBe(SCENE_WIDTH);
    expect(roomOf(1).y).toBe(WALL_HEIGHT);
    expect(roomOf(2).x).toBe(0);
    expect(roomOf(2).y + roomOf(2).height).toBe(SCENE_HEIGHT);
    expect(roomOf(3).x + roomOf(3).width).toBe(SCENE_WIDTH);
    expect(roomOf(3).y + roomOf(3).height).toBe(SCENE_HEIGHT);
  });

  it("leaves a lobby between the rooms, wide enough for chelo's desk", () => {
    const left = roomOf(0);
    const right = roomOf(1);

    expect(right.x - (left.x + left.width)).toBeGreaterThanOrEqual(DESK_WIDTH + 48);
  });

  it("never lets two rooms overlap", () => {
    for (const a of SECTORS) {
      for (const b of SECTORS) {
        if (a >= b) continue;
        const [ra, rb] = [roomOf(a), roomOf(b)];
        const apart =
          ra.x + ra.width <= rb.x || rb.x + rb.width <= ra.x || ra.y + ra.height <= rb.y || rb.y + rb.height <= ra.y;
        expect(apart).toBe(true);
      }
    }
  });

  it("puts each room's doorway on the wall that faces the lobby", () => {
    expect(doorwayOf(0).x).toBe(roomOf(0).x + roomOf(0).width);
    expect(doorwayOf(2).x).toBe(roomOf(2).x + roomOf(2).width);
    expect(doorwayOf(1).x).toBe(roomOf(1).x);
    expect(doorwayOf(3).x).toBe(roomOf(3).x);
    for (const sector of SECTORS) {
      const room = roomOf(sector);
      expect(doorwayOf(sector).y).toBeGreaterThan(room.y);
      expect(doorwayOf(sector).y).toBeLessThan(room.y + room.height);
    }
  });
});

describe("the desks", () => {
  it("fits five desks, with their monitors and name plates, inside every room", () => {
    for (const sector of SECTORS) {
      const room = roomOf(sector);
      for (const slot of SLOTS) {
        const desk = deskPosition(sector, slot);

        expect(desk.x).toBeGreaterThanOrEqual(room.x);
        expect(desk.x + DESK_WIDTH).toBeLessThanOrEqual(room.x + room.width);
        expect(desk.y - 12).toBeGreaterThan(room.y);
        expect(desk.y + DESK_HEIGHT + 12).toBeLessThanOrEqual(room.y + room.height);
      }
    }
  });

  it("never puts two desks in the same place", () => {
    const places = SECTORS.flatMap((sector) =>
      SLOTS.map((slot) => {
        const { x, y } = deskPosition(sector, slot);
        return `${String(x)},${String(y)}`;
      }),
    );

    expect(new Set(places).size).toBe(SECTORS.length * DESKS_PER_ROOM);
  });

  it("has five desks in a room, three in the front row and two behind", () => {
    const rows = SLOTS.map((slot) => deskPosition(0, slot).y);

    expect(DESKS_PER_ROOM).toBe(5);
    expect(rows.slice(0, 3)).toEqual([rows[0], rows[0], rows[0]]);
    expect(rows.slice(3)).toEqual([rows[3], rows[3]]);
    expect(rows[3]).toBeGreaterThan(rows[0] ?? 0);
  });

  it("starts a room over when it has more agents than desks", () => {
    expect(deskPosition(2, DESKS_PER_ROOM)).toEqual(deskPosition(2, 0));
  });

  it("puts chelo in the middle, between the rooms", () => {
    expect(BOSS_DESK.x).toBeGreaterThanOrEqual(roomOf(0).x + roomOf(0).width);
    expect(BOSS_DESK.x + DESK_WIDTH).toBeLessThanOrEqual(roomOf(1).x);
    expect(BOSS_DESK.y).toBeGreaterThan(roomOf(0).y);
    expect(BOSS_DESK.y).toBeLessThan(roomOf(2).y);
  });

  it("sits an agent behind the middle of its desk", () => {
    const desk = deskPosition(1, 3);

    expect(seatFor(desk)).toEqual({ x: desk.x + 10, y: desk.y - 12 });
  });
});

describe("walking to a desk", () => {
  it("goes from the door, through the doorway of its own room, to the seat", () => {
    for (const sector of SECTORS) {
      for (const slot of SLOTS) {
        const desk = deskPosition(sector, slot);

        const route = routeToSeat(sector, desk);

        expect(route[0]?.y).toBe(DOOR.y);
        expect(route.at(-1)).toEqual(seatFor(desk));
        const doorway = doorwayOf(sector);
        const row = route.filter((point) => point.y === doorway.y);
        expect(Math.min(...row.map((p) => p.x))).toBeLessThanOrEqual(Math.min(doorway.x, desk.x));
        expect(Math.max(...row.map((p) => p.x))).toBeGreaterThanOrEqual(Math.max(doorway.x, desk.x - 8));
      }
    }
  });

  it("only ever stops at points that are clear of every desk", () => {
    for (const sector of SECTORS) {
      const desks = [BOSS_DESK, ...SLOTS.map((slot) => deskPosition(sector, slot))];
      for (const slot of SLOTS) {
        const route = routeToSeat(sector, deskPosition(sector, slot));
        // The last point is the seat itself, which is behind its own desk by design.
        for (const point of route.slice(0, -1)) {
          expect(desks.some((desk) => inside(point, desk))).toBe(false);
        }
      }
    }
  });
});

describe("walking to chelo's desk", () => {
  it("goes straight up the lobby from the door", () => {
    const route = routeToBossSeat();

    expect(route[0]?.y).toBe(DOOR.y);
    expect(route.at(-1)).toEqual(seatFor(BOSS_DESK));
    expect(route[0]?.x).toBe(route[1]?.x);
  });
});
