import { describe, expect, it } from "vitest";
import { SCENE_HEIGHT, SCENE_WIDTH } from "./layout";
import { toScenePoint } from "./pointer";

describe("toScenePoint", () => {
  it("turns a place on the page into a place in the office, whatever size it is shown at", () => {
    const box = { left: 100, top: 50, width: SCENE_WIDTH * 2, height: SCENE_HEIGHT * 2 };

    expect(toScenePoint(100, 50, box)).toEqual({ x: 0, y: 0 });
    expect(toScenePoint(300, 250, box)).toEqual({ x: 100, y: 100 });
  });

  it("leaves out the empty bands beside a picture that does not fill its box", () => {
    const wide = { left: 0, top: 0, width: SCENE_WIDTH + 80, height: SCENE_HEIGHT };
    const tall = { left: 0, top: 0, width: SCENE_WIDTH, height: SCENE_HEIGHT + 60 };

    expect(toScenePoint(40, 0, wide)).toEqual({ x: 0, y: 0 });
    expect(toScenePoint(0, 30, tall)).toEqual({ x: 0, y: 0 });
  });

  it("gives nowhere for a picture that has no size yet", () => {
    expect(toScenePoint(10, 10, { left: 0, top: 0, width: 0, height: 0 })).toBeNull();
  });
});
