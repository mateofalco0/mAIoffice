import { ORCHESTRATOR_ID } from "../domain/orchestrator";

export interface Appearance {
  readonly hair: string;
  readonly shirt: string;
  readonly skin: string;
  readonly accent: string;
  readonly pants: string;
}

const HAIRS = ["#2b2118", "#6b4226", "#c9a227", "#8a8a8a", "#b5482c", "#1c1c28"] as const;
const SHIRTS = ["#d9534f", "#4f8fd9", "#e0a526", "#5fb878", "#b06ad4", "#e07a3f", "#3fb5b0"] as const;
const SKINS = ["#f1c9a5", "#e0ac85", "#c68a5b", "#8d5a3a", "#f6d7bd"] as const;

// The orchestrator is the only one in a dark suit with a gold tie, so it is easy to find.
const ORCHESTRATOR_LOOK: Appearance = {
  hair: "#1c1c28",
  shirt: "#2d3a63",
  skin: "#e0ac85",
  accent: "#f2c94c",
  pants: "#1d2433",
};
const COLLAR = "#f4f1e8";
const TROUSERS = "#394254";

const FNV_OFFSET = 2166136261;
const FNV_PRIME = 16777619;

// The same name always gives the same number, so an agent keeps its look between visits.
function hash(text: string): number {
  let value = FNV_OFFSET;
  for (const character of text) {
    value = Math.imul(value ^ character.charCodeAt(0), FNV_PRIME) >>> 0;
  }
  return value;
}

function pick<T>(options: readonly T[], seed: number): T {
  return options[seed % options.length] as T;
}

export function appearanceFor(agentId: string): Appearance {
  if (agentId === ORCHESTRATOR_ID) return ORCHESTRATOR_LOOK;
  const seed = hash(agentId);
  return {
    hair: pick(HAIRS, seed),
    shirt: pick(SHIRTS, seed >>> 3),
    skin: pick(SKINS, seed >>> 7),
    accent: COLLAR,
    pants: TROUSERS,
  };
}
