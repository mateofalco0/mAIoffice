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

const SECTORS = ["Development", "Inbox", "Documents", "General"];
// The signs on the four rooms are written too, so what is on the desks is what is left.
function onDesks(): string[] {
  return context.texts.filter((text) => !SECTORS.includes(text));
}

const CHELO = { id: "chelo", status: "idle" } as const;
const MAILER = { id: "mailer", status: "working" } as const;

describe("OfficeCanvas", () => {
  it("is a picture of the office with a text description for screen readers", () => {
    render(<OfficeCanvas agents={[CHELO]} sectorNames={SECTORS} reducedMotion={false} />);

    const canvas = screen.getByRole("img", { name: /office/i });

    expect(canvas.getAttribute("width")).toBe("480");
    expect(canvas.getAttribute("height")).toBe("320");
  });

  it("paints the room as soon as the browser is ready for a frame", () => {
    render(<OfficeCanvas agents={[]} sectorNames={SECTORS} reducedMotion={false} />);

    runFrame(16);

    expect(context.rects).toBeGreaterThan(0);
  });

  it("keeps painting, one frame after another", () => {
    render(<OfficeCanvas agents={[]} sectorNames={SECTORS} reducedMotion={false} />);

    runFrame(16);

    expect(pending).toHaveLength(1);
  });

  it("puts each agent in the room with its name on the desk", () => {
    render(<OfficeCanvas agents={[CHELO, MAILER]} sectorNames={SECTORS} reducedMotion={false} />);

    runFrame(16);

    expect(onDesks()).toEqual(["chelo", "mailer"]);
  });

  it("writes the name of each sector on its room", () => {
    render(<OfficeCanvas agents={[CHELO]} sectorNames={["Dev", "Mail", "Docs", "General"]} reducedMotion={false} />);

    runFrame(0);

    expect(context.texts).toEqual(expect.arrayContaining(["Dev", "Mail", "Docs", "General"]));
  });

  it("changes a sign when the sector is renamed", () => {
    const { rerender } = render(<OfficeCanvas agents={[CHELO]} sectorNames={SECTORS} reducedMotion={false} />);
    runFrame(0);

    rerender(<OfficeCanvas agents={[CHELO]} sectorNames={["Dev", "Mail", "Docs", "Sales"]} reducedMotion={false} />);
    runFrame(16);

    expect(context.texts).toContain("Sales");
  });

  it("seats an agent in the room it works in", () => {
    render(<OfficeCanvas agents={[CHELO, { ...MAILER, sector: 3 }]} sectorNames={SECTORS} reducedMotion />);

    runFrame(0);

    expect(context.texts).toContain("mailer");
  });

  it("lets in an agent that arrives later", () => {
    const { rerender } = render(<OfficeCanvas agents={[CHELO]} sectorNames={SECTORS} reducedMotion={false} />);
    runFrame(16);

    rerender(<OfficeCanvas agents={[CHELO, MAILER]} sectorNames={SECTORS} reducedMotion={false} />);
    context.texts.length = 0;
    runFrame(32);

    expect(onDesks()).toEqual(["chelo", "mailer"]);
  });

  it("seats everyone at once for people who asked for less motion", () => {
    render(<OfficeCanvas agents={[CHELO, MAILER]} sectorNames={SECTORS} reducedMotion />);

    runFrame(16);
    runFrame(5000);

    expect(onDesks()).toEqual(["chelo", "mailer", "chelo", "mailer"]);
  });

  it("stops painting when the page goes away", () => {
    const { unmount } = render(<OfficeCanvas agents={[]} sectorNames={SECTORS} reducedMotion={false} />);

    unmount();

    expect(cancelled).toHaveLength(1);
  });

  it("does not try to paint where the browser has no canvas", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    render(<OfficeCanvas agents={[CHELO]} sectorNames={SECTORS} reducedMotion={false} />);

    expect(pending).toHaveLength(0);
  });
});
