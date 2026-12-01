import { describe, expect, it } from "vitest";
import { contextLevel, contextPercent, formatTokens } from "./context-gauge";

describe("contextPercent", () => {
  it("is how much of the window the conversation fills, rounded", () => {
    expect(contextPercent(250_000, 1_000_000)).toBe(25);
    expect(contextPercent(333, 1000)).toBe(33);
  });

  it("never goes past a full window", () => {
    expect(contextPercent(1_200_000, 1_000_000)).toBe(100);
  });

  it("is unknown until the size of the window is known", () => {
    expect(contextPercent(5000, 0)).toBeNull();
    expect(contextPercent(5000, undefined)).toBeNull();
    expect(contextPercent(undefined, 1000)).toBeNull();
  });
});

describe("contextLevel", () => {
  it.each([
    [0, "low"],
    [59, "low"],
    [60, "medium"],
    [79, "medium"],
    [80, "high"],
    [100, "high"],
  ] as const)("calls %j percent %s", (percent, level) => {
    expect(contextLevel(percent)).toBe(level);
  });
});

describe("formatTokens", () => {
  it.each([
    [0, "0"],
    [850, "850"],
    [1000, "1k"],
    [32_248, "32k"],
    [999_999, "1000k"],
    [1_000_000, "1M"],
    [1_500_000, "1.5M"],
  ])("writes %j as %s", (tokens, text) => {
    expect(formatTokens(tokens)).toBe(text);
  });
});
