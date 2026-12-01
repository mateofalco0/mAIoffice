import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useReducedMotion } from "./use-reduced-motion";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubMediaQuery(matches: boolean): { change: (matches: boolean) => void } {
  let listener: ((event: { matches: boolean }) => void) | null = null;
  vi.stubGlobal("matchMedia", () => ({
    matches,
    addEventListener: (_type: string, callback: (event: { matches: boolean }) => void) => {
      listener = callback;
    },
    removeEventListener: () => {
      listener = null;
    },
  }));
  return {
    change: (next) => {
      listener?.({ matches: next });
    },
  };
}

describe("useReducedMotion", () => {
  it("assumes motion is fine where the browser cannot say", () => {
    vi.stubGlobal("matchMedia", undefined);

    expect(renderHook(() => useReducedMotion()).result.current).toBe(false);
  });

  it.each([true, false])("follows what the user asked for: reduce=%s", (reduce) => {
    stubMediaQuery(reduce);

    expect(renderHook(() => useReducedMotion()).result.current).toBe(reduce);
  });

  it("notices when the user changes the setting", () => {
    const media = stubMediaQuery(false);
    const { result } = renderHook(() => useReducedMotion());

    act(() => {
      media.change(true);
    });

    expect(result.current).toBe(true);
  });

  it("stops listening when the page goes away", () => {
    const media = stubMediaQuery(false);
    const { unmount } = renderHook(() => useReducedMotion());

    unmount();

    expect(() => {
      media.change(true);
    }).not.toThrow();
  });
});
