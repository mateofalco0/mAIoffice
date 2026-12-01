import { describe, expect, it } from "vitest";
import {
  BOSS_DESK,
  CORRIDOR_Y,
  DOOR,
  MAX_DESKS,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  deskPosition,
  routeToSeat,
  seatFor,
} from "./layout";

describe("the office layout", () => {
  it("puts every desk inside the room", () => {
    for (let index = 0; index < MAX_DESKS; index += 1) {
      const desk = deskPosition(index);

      expect(desk.x).toBeGreaterThanOrEqual(0);
      expect(desk.x + 32).toBeLessThanOrEqual(SCENE_WIDTH);
      expect(desk.y + 14).toBeLessThanOrEqual(SCENE_HEIGHT);
    }
    expect(BOSS_DESK.y).toBeLessThan(deskPosition(0).y);
  });

  it("never puts two desks in the same place", () => {
    const places = Array.from({ length: MAX_DESKS }, (_, index) => {
      const { x, y } = deskPosition(index);
      return `${String(x)},${String(y)}`;
    });

    expect(new Set(places).size).toBe(MAX_DESKS);
  });

  it("starts over when there are more agents than desks", () => {
    expect(deskPosition(MAX_DESKS)).toEqual(deskPosition(0));
  });

  it("sits an agent behind the middle of its desk", () => {
    const desk = deskPosition(3);

    expect(seatFor(desk)).toEqual({ x: desk.x + 10, y: desk.y - 12 });
  });

  it("walks from the door through the corridor and around the desk to the seat", () => {
    const desk = deskPosition(0);

    const route = routeToSeat(desk);

    expect(route).toHaveLength(4);
    expect(route[0]).toEqual({ x: DOOR.x, y: CORRIDOR_Y });
    expect(route.at(-1)).toEqual(seatFor(desk));
    expect(route[1]?.x).toBeLessThan(desk.x);
  });
});
