import type { Appearance } from "./appearance";

export type Pose = "walking" | "idle" | "working" | "waiting";
export type Sprite = readonly string[];
// A colour for each letter used in a sprite, or null where nothing is drawn.
export type Palette = Readonly<Record<string, string | null>>;

export const SPRITE_WIDTH = 12;
export const SPRITE_HEIGHT = 18;

const HEAD: Sprite = [
  "....hhhh....",
  "...hhhhhh...",
  "...hhhhhh...",
  "...ssssss...",
  "...sesses...",
  "...ssssss...",
  "....ssss....",
];
const TORSO: Sprite = [
  "..tttttttt..",
  ".sttttttttt.",
  ".stttyytttt.",
  ".stttyytttt.",
  "..tttttttt..",
  "..tttttttt..",
];
const STANDING_LEGS: Sprite = [
  "...pppppp...",
  "...pppppp...",
  "...pp..pp...",
  "...pp..pp...",
  "...dd..dd...",
];
const STRIDE_LEGS: Sprite = [
  "..pp....pp..",
  "..pp....pp..",
  "..pp....pp..",
  ".pp......pp.",
  ".dd......dd.",
];
const TOGETHER_LEGS: Sprite = [
  "....pppp....",
  "....pppp....",
  "....pppp....",
  "....pppp....",
  "....dddd....",
];
// Hands over the keyboard, one hand and then the other.
const TYPING: readonly [Sprite, Sprite] = [
  ["..tstttttst.", "..tttttttt.."],
  ["..tttttttt..", "..tstttttst."],
];
// An arm in the air to get the user's attention.
const HAND_UP_HEAD: Sprite = [
  "....hhhh....",
  "...hhhhhh...",
  "...hhhhhh...",
  "...ssssss...",
  "...sesses.s.",
  "...ssssss.s.",
  "....ssss..s.",
];
const HAND_UP_ARM: Sprite = [
  "..tttttttts.",
  ".sttttttttt.",
  ".stttyytttt.",
  ".stttyytttt.",
  "..tttttttt..",
  "..tttttttt..",
];

export function characterSprite(pose: Pose, frame: 0 | 1): Sprite {
  switch (pose) {
    case "walking":
      return [...HEAD, ...TORSO, ...(frame === 0 ? STRIDE_LEGS : TOGETHER_LEGS)];
    case "working": {
      const typing = TYPING[frame];
      return [...HEAD, ...TORSO.slice(0, 4), ...typing, ...STANDING_LEGS];
    }
    case "waiting":
      return [...HAND_UP_HEAD, ...HAND_UP_ARM, ...STANDING_LEGS];
    case "idle":
      return [...HEAD, ...TORSO, ...STANDING_LEGS];
  }
}

export function characterPalette(look: Appearance): Palette {
  return {
    ".": null,
    h: look.hair,
    s: look.skin,
    e: "#1d1b26",
    t: look.shirt,
    y: look.accent,
    p: look.pants,
    d: "#232733",
  };
}

// The speech bubble with an exclamation mark that appears over someone waiting for the user.
export const EXCLAMATION: Sprite = [
  ".bbbbb.",
  "bbbybbb",
  "bbbybbb",
  "bbbybbb",
  "bbbbbbb",
  "bbbybbb",
  ".bbbbb.",
  "..bbb..",
  "...b...",
];
export const BUBBLE_PALETTE: Palette = { ".": null, b: "#fff3c4", y: "#e08a00" };
