import { describe, expect, it } from "vitest";
import {
  DEFAULT_SOUND_PREFERENCES,
  parseSoundPreferences,
  serializeSoundPreferences,
  shouldChime,
  toggleAgentSound,
  toggleSound,
} from "./sound-preferences";

describe("the defaults", () => {
  it("make a sound for every agent, because someone who wanted none would say so", () => {
    expect(DEFAULT_SOUND_PREFERENCES).toEqual({ enabled: true, mutedAgents: [] });
    expect(shouldChime(DEFAULT_SOUND_PREFERENCES, "backend")).toBe(true);
  });
});

describe("shouldChime", () => {
  it("is silent for a muted agent and loud for the others", () => {
    const preferences = { enabled: true, mutedAgents: ["backend"] };

    expect(shouldChime(preferences, "backend")).toBe(false);
    expect(shouldChime(preferences, "mailer")).toBe(true);
  });

  it("is silent for everyone once sound is turned off", () => {
    expect(shouldChime({ enabled: false, mutedAgents: [] }, "mailer")).toBe(false);
  });
});

describe("toggleSound", () => {
  it("turns the sound off and on again, leaving the muted agents as they were", () => {
    const off = toggleSound({ enabled: true, mutedAgents: ["a"] });

    expect(off).toEqual({ enabled: false, mutedAgents: ["a"] });
    expect(toggleSound(off)).toEqual({ enabled: true, mutedAgents: ["a"] });
  });
});

describe("toggleAgentSound", () => {
  it("mutes an agent and unmutes it again", () => {
    const muted = toggleAgentSound(DEFAULT_SOUND_PREFERENCES, "backend");

    expect(muted.mutedAgents).toEqual(["backend"]);
    expect(toggleAgentSound(muted, "backend").mutedAgents).toEqual([]);
  });

  it("leaves the other muted agents alone", () => {
    const both = toggleAgentSound({ enabled: true, mutedAgents: ["a"] }, "b");

    expect(both.mutedAgents).toEqual(["a", "b"]);
  });
});

describe("what is kept between visits", () => {
  it("comes back the same", () => {
    const preferences = { enabled: false, mutedAgents: ["a", "b"] };

    expect(parseSoundPreferences(serializeSoundPreferences(preferences))).toEqual(preferences);
  });

  it.each([null, "", "not json", "[]", "3", '{"enabled": "yes"}', '{"mutedAgents": 3}'])(
    "falls back to the defaults for %j",
    (raw) => {
      expect(parseSoundPreferences(raw)).toEqual(DEFAULT_SOUND_PREFERENCES);
    },
  );

  it("keeps what is usable of a partly damaged value", () => {
    expect(parseSoundPreferences('{"enabled": false, "mutedAgents": ["a", 3, "b"]}')).toEqual({
      enabled: false,
      mutedAgents: ["a", "b"],
    });
  });
});
