export const DEFAULT_MODEL = "sonnet";

// The aliases Claude Code accepts, with the trade-off that matters for the bill.
export const MODEL_CHOICES: readonly { readonly value: string; readonly label: string }[] = [
  { value: "haiku", label: "Haiku: cheapest, for simple jobs" },
  { value: "sonnet", label: "Sonnet: balanced" },
  { value: "opus", label: "Opus: hardest thinking, costs the most" },
];
