import { afterEach, describe, expect, it, vi } from "vitest";
import { createChime, playChime, type AudioContextLike } from "./chime";

afterEach(() => {
  vi.unstubAllGlobals();
});

function fakeContext(state = "running") {
  const started: number[] = [];
  const context = {
    currentTime: 10,
    state,
    destination: {},
    resume: vi.fn(),
    createGain: () => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() }),
    createOscillator: () => ({
      type: "sine",
      frequency: { value: 0 },
      connect: vi.fn(),
      start: (when: number) => started.push(when),
      stop: vi.fn(),
    }),
  };
  return { context: context as unknown as AudioContextLike, started, resume: context.resume };
}

describe("createChime", () => {
  it("plays two notes one after the other", () => {
    const { context, started } = fakeContext();

    createChime(() => context)();

    expect(started).toHaveLength(2);
    expect(started[1]).toBeGreaterThan(started[0] ?? 0);
  });

  it("makes its audio context once and keeps it", () => {
    const { context } = fakeContext();
    const make = vi.fn(() => context);
    const chime = createChime(make);

    chime();
    chime();

    expect(make).toHaveBeenCalledOnce();
  });

  it("wakes the audio up when the browser had put it to sleep", () => {
    const { context, resume } = fakeContext("suspended");

    createChime(() => context)();

    expect(resume).toHaveBeenCalledOnce();
  });

  it("does nothing, and does not fail, where there is no audio", () => {
    expect(() => {
      createChime(() => null)();
    }).not.toThrow();
  });
});

describe("playChime", () => {
  it("is silent where the browser has no audio", () => {
    vi.stubGlobal("AudioContext", undefined);

    expect(() => {
      playChime();
    }).not.toThrow();
  });

  it("uses the browser's audio when there is some", () => {
    const { context, started } = fakeContext();
    vi.stubGlobal("AudioContext", function AudioContext() {
      return context;
    });

    playChime();

    expect(started).toHaveLength(2);
  });
});
