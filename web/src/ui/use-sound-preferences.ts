import { useState } from "react";
import {
  DEFAULT_SOUND_PREFERENCES,
  parseSoundPreferences,
  serializeSoundPreferences,
  type SoundPreferences,
} from "../domain/sound-preferences";

const STORAGE_KEY = "office.sound";

function readKept(): SoundPreferences {
  try {
    return parseSoundPreferences(localStorage.getItem(STORAGE_KEY));
  } catch {
    // A browser can refuse storage, and then the sound simply starts on.
    return DEFAULT_SOUND_PREFERENCES;
  }
}

// The sound choices, kept in the browser so they are the same the next time the page opens.
export function useSoundPreferences(): [SoundPreferences, (change: (current: SoundPreferences) => SoundPreferences) => void] {
  const [preferences, setPreferences] = useState(readKept);

  function update(change: (current: SoundPreferences) => SoundPreferences): void {
    const next = change(preferences);
    setPreferences(next);
    try {
      localStorage.setItem(STORAGE_KEY, serializeSoundPreferences(next));
    } catch {
      // Not kept, but it still applies until the page is closed.
    }
  }

  return [preferences, update];
}
