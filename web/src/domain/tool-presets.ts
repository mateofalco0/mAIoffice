export type ToolPresetKey = "read-only" | "edit" | "all";

interface ToolPreset {
  readonly label: string;
  // An empty list is how Claude Code says "every tool".
  readonly tools: readonly string[];
}

export const TOOL_PRESETS: Record<ToolPresetKey, ToolPreset> = {
  "read-only": { label: "Read only (Read, Grep, Glob)", tools: ["Read", "Grep", "Glob"] },
  edit: {
    label: "Read and edit files (Read, Grep, Glob, Edit, Write)",
    tools: ["Read", "Grep", "Glob", "Edit", "Write"],
  },
  all: { label: "Every tool", tools: [] },
};

// The narrowest preset is the default: more power is something the user opts into.
export const DEFAULT_TOOL_PRESET: ToolPresetKey = "read-only";

export function parseToolPreset(value: string): ToolPresetKey {
  return value === "edit" || value === "all" ? value : DEFAULT_TOOL_PRESET;
}
