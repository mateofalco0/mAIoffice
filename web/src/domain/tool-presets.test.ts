import { describe, expect, it } from "vitest";
import { DEFAULT_TOOL_PRESET, parseToolPreset } from "./tool-presets";

describe("parseToolPreset", () => {
  it.each(["read-only", "edit", "all"] as const)("knows %s", (key) => {
    expect(parseToolPreset(key)).toBe(key);
  });

  it("falls back to the narrowest preset for anything else", () => {
    expect(parseToolPreset("root")).toBe(DEFAULT_TOOL_PRESET);
    expect(DEFAULT_TOOL_PRESET).toBe("read-only");
  });
});
