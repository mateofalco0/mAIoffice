const PERCENT = 100;
const MEDIUM_FROM_PERCENT = 60;
const HIGH_FROM_PERCENT = 80;
const THOUSAND = 1000;
const MILLION = 1_000_000;

export type ContextLevel = "low" | "medium" | "high";

// How much of the window the conversation fills, or null while the window size is not known.
export function contextPercent(tokens: number | undefined, window: number | undefined): number | null {
  if (tokens === undefined || window === undefined || window <= 0) return null;
  return Math.min(PERCENT, Math.round((tokens / window) * PERCENT));
}

// The fuller the context, the more every message costs, so the warning grows with it.
export function contextLevel(percent: number): ContextLevel {
  if (percent >= HIGH_FROM_PERCENT) return "high";
  return percent >= MEDIUM_FROM_PERCENT ? "medium" : "low";
}

export function formatTokens(tokens: number): string {
  if (tokens < THOUSAND) return String(tokens);
  if (tokens < MILLION) return `${String(Math.round(tokens / THOUSAND))}k`;
  return `${String(parseFloat((tokens / MILLION).toFixed(1)))}M`;
}
