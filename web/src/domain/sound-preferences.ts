// What the user chose about the sound that plays when an agent finishes.
export interface SoundPreferences {
  // Off silences everyone at once.
  readonly enabled: boolean;
  // The agents that stay quiet even while the sound is on.
  readonly mutedAgents: readonly string[];
}

// A sound for everyone to begin with, because someone who wants none can turn it off.
export const DEFAULT_SOUND_PREFERENCES: SoundPreferences = { enabled: true, mutedAgents: [] };

export function shouldChime(preferences: SoundPreferences, agentId: string): boolean {
  return preferences.enabled && !preferences.mutedAgents.includes(agentId);
}

export function toggleSound(preferences: SoundPreferences): SoundPreferences {
  return { ...preferences, enabled: !preferences.enabled };
}

export function toggleAgentSound(preferences: SoundPreferences, agentId: string): SoundPreferences {
  const mutedAgents = preferences.mutedAgents.includes(agentId)
    ? preferences.mutedAgents.filter((muted) => muted !== agentId)
    : [...preferences.mutedAgents, agentId];
  return { ...preferences, mutedAgents };
}

export function serializeSoundPreferences(preferences: SoundPreferences): string {
  return JSON.stringify(preferences);
}

// What was kept may be missing or damaged, and then the defaults apply for whatever is unusable.
export function parseSoundPreferences(raw: string | null): SoundPreferences {
  if (raw === null) return DEFAULT_SOUND_PREFERENCES;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return DEFAULT_SOUND_PREFERENCES;
  }
  if (typeof parsed !== "object" || parsed === null) return DEFAULT_SOUND_PREFERENCES;
  const { enabled, mutedAgents } = parsed as Record<string, unknown>;
  return {
    enabled: typeof enabled === "boolean" ? enabled : DEFAULT_SOUND_PREFERENCES.enabled,
    mutedAgents: Array.isArray(mutedAgents)
      ? mutedAgents.filter((agent): agent is string => typeof agent === "string")
      : DEFAULT_SOUND_PREFERENCES.mutedAgents,
  };
}
