import { describe, expect, it } from "vitest";
import { frameAt, poseFor } from "./pose";

describe("poseFor", () => {
  it("walks while moving, whatever the status says", () => {
    expect(poseFor(true, "working")).toBe("walking");
  });

  it.each([
    ["idle", "idle"],
    ["working", "working"],
    ["waiting_for_input", "waiting"],
  ] as const)("shows %s as %s once seated", (status, pose) => {
    expect(poseFor(false, status)).toBe(pose);
  });
});

describe("frameAt", () => {
  it("alternates between two frames at the given pace", () => {
    expect([0, 249, 250, 499, 500].map((time) => frameAt(time, 250))).toEqual([0, 0, 1, 1, 0]);
  });
});
