import { describe, expect, it } from "vitest";
import { appearanceFor } from "./appearance";
import {
  EXCLAMATION,
  SPRITE_HEIGHT,
  SPRITE_WIDTH,
  characterPalette,
  characterSprite,
  type Pose,
} from "./sprites";

const POSES: readonly Pose[] = ["walking", "idle", "working", "waiting"];

describe("character sprites", () => {
  it.each(POSES)("%s has the same size in both frames", (pose) => {
    for (const frame of [0, 1] as const) {
      const sprite = characterSprite(pose, frame);

      expect(sprite).toHaveLength(SPRITE_HEIGHT);
      expect(sprite.every((row) => row.length === SPRITE_WIDTH)).toBe(true);
    }
  });

  it.each(["walking", "working"] as const)("moves between the two frames when %s", (pose) => {
    expect(characterSprite(pose, 0)).not.toEqual(characterSprite(pose, 1));
  });

  it.each(["idle", "waiting"] as const)("holds still when %s", (pose) => {
    expect(characterSprite(pose, 0)).toEqual(characterSprite(pose, 1));
  });

  it("raises a hand to call for attention when waiting", () => {
    expect(characterSprite("waiting", 0)).not.toEqual(characterSprite("idle", 0));
  });

  it("only uses colours the palette knows about", () => {
    const palette = characterPalette(appearanceFor("mailer"));
    const used = new Set(POSES.flatMap((pose) => characterSprite(pose, 1).join("").split("")));

    for (const key of used) expect(key in palette).toBe(true);
  });

  it("colours hair, shirt and skin from the agent's look", () => {
    const look = appearanceFor("mailer");
    const palette = characterPalette(look);

    expect([palette.h, palette.t, palette.s]).toEqual([look.hair, look.shirt, look.skin]);
    expect(palette["."]).toBeNull();
  });

  it("has an exclamation mark for when someone is waiting for the user", () => {
    expect(EXCLAMATION.length).toBeGreaterThan(0);
    expect(new Set(EXCLAMATION.map((row) => row.length)).size).toBe(1);
  });
});
