import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeContext } from "../test-support/fake-context";
import { OfficeCanvas } from "./office-canvas";

type FrameCallback = (time: number) => void;

let context: FakeContext;
let pending: FrameCallback[];
let cancelled: number[];

function runFrame(time: number): void {
  const callbacks = pending;
  pending = [];
  for (const callback of callbacks) callback(time);
}

beforeEach(() => {
  context = new FakeContext();
  pending = [];
  cancelled = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  vi.stubGlobal("requestAnimationFrame", (callback: FrameCallback) => pending.push(callback));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => cancelled.push(id));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const CHELO = { id: "chelo", status: "idle" } as const;
const MAILER = { id: "mailer", status: "working" } as const;

describe("OfficeCanvas", () => {
  it("is a picture of the office with a text description for screen readers", () => {
    render(<OfficeCanvas agents={[CHELO]} reducedMotion={false} />);

    const canvas = screen.getByRole("img", { name: /office/i });

    expect(canvas.getAttribute("width")).toBe("352");
    expect(canvas.getAttribute("height")).toBe("192");
  });

  it("paints the room as soon as the browser is ready for a frame", () => {
    render(<OfficeCanvas agents={[]} reducedMotion={false} />);

    runFrame(16);

    expect(context.rects).toBeGreaterThan(0);
  });

  it("keeps painting, one frame after another", () => {
    render(<OfficeCanvas agents={[]} reducedMotion={false} />);

    runFrame(16);

    expect(pending).toHaveLength(1);
  });

  it("puts each agent in the room with its name on the desk", () => {
    render(<OfficeCanvas agents={[CHELO, MAILER]} reducedMotion={false} />);

    runFrame(16);

    expect(context.texts).toEqual(["chelo", "mailer"]);
  });

  it("lets in an agent that arrives later", () => {
    const { rerender } = render(<OfficeCanvas agents={[CHELO]} reducedMotion={false} />);
    runFrame(16);

    rerender(<OfficeCanvas agents={[CHELO, MAILER]} reducedMotion={false} />);
    context.texts.length = 0;
    runFrame(32);

    expect(context.texts).toEqual(["chelo", "mailer"]);
  });

  it("seats everyone at once for people who asked for less motion", () => {
    render(<OfficeCanvas agents={[CHELO, MAILER]} reducedMotion />);

    runFrame(16);
    runFrame(5000);

    expect(context.texts).toEqual(["chelo", "mailer", "chelo", "mailer"]);
  });

  it("stops painting when the page goes away", () => {
    const { unmount } = render(<OfficeCanvas agents={[]} reducedMotion={false} />);

    unmount();

    expect(cancelled).toHaveLength(1);
  });

  it("does not try to paint where the browser has no canvas", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    render(<OfficeCanvas agents={[CHELO]} reducedMotion={false} />);

    expect(pending).toHaveLength(0);
  });
});
