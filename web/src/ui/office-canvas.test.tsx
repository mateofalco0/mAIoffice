import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SCENE_HEIGHT, SCENE_WIDTH, deskPosition, restPlace, roomOf, type Point } from "../scene/layout";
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
    expect(canvas.getAttribute("height")).toBe("424");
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

describe("OfficeCanvas, with nothing to do", () => {
  const IDLE = { id: "mailer", status: "idle" } as const;

  function occurrences(name: string): number {
    return context.texts.filter((text) => text === name).length;
  }

  it("has an idle agent away playing, and calls it back when it has work", () => {
    const { rerender } = render(<OfficeCanvas agents={[IDLE]} sectorNames={SECTORS} reducedMotion />);
    runFrame(0);
    // Its name is on its desk and over its head where it plays.
    expect(occurrences("mailer")).toBe(2);

    rerender(<OfficeCanvas agents={[{ ...IDLE, status: "working" }]} sectorNames={SECTORS} reducedMotion />);
    context.texts.length = 0;
    runFrame(16);
    expect(occurrences("mailer")).toBe(1);
  });
});

describe("OfficeCanvas, dragging", () => {
  const WORKER = { id: "mailer", status: "idle", sector: 0 } as const;

  // The picture is shown at its own size, at the corner of the page.
  function shown(onMove?: (id: string, sector: number) => void): HTMLElement {
    vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT));
    vi.spyOn(HTMLCanvasElement.prototype, "clientWidth", "get").mockReturnValue(SCENE_WIDTH);
    vi.spyOn(HTMLCanvasElement.prototype, "clientHeight", "get").mockReturnValue(SCENE_HEIGHT);
    render(<OfficeCanvas agents={[CHELO, WORKER]} sectorNames={SECTORS} reducedMotion onMove={onMove} />);
    runFrame(0);
    return screen.getByRole("img", { name: /office/i });
  }

  const at = (point: Point) => ({ clientX: point.x, clientY: point.y });
  const DESK: Point = { x: deskPosition(0, 0).x + 16, y: deskPosition(0, 0).y + 5 };
  const room = (sector: number): Point => ({ x: roomOf(sector).x + 90, y: roomOf(sector).y + 60 });

  function drag(canvas: HTMLElement, from: Point, to: Point): void {
    fireEvent.pointerDown(canvas, at(from));
    fireEvent.pointerMove(canvas, at(to));
    runFrame(16);
    fireEvent.pointerUp(canvas, at(to));
  }

  it("moves an agent dropped on another sector", () => {
    const onMove = vi.fn();

    drag(shown(onMove), DESK, room(3));

    expect(onMove).toHaveBeenCalledExactlyOnceWith("mailer", 3);
  });

  it.each([
    ["its own sector", room(0)],
    ["the lobby", { x: 240, y: 100 }],
    ["the pool", restPlace(3)],
  ])("moves nothing when dropped on %s", (_, to) => {
    const onMove = vi.fn();

    drag(shown(onMove), DESK, to);

    expect(onMove).not.toHaveBeenCalled();
  });

  it("moves nothing when the drag starts on empty floor", () => {
    const onMove = vi.fn();

    drag(shown(onMove), { x: 100, y: 180 }, room(3));

    expect(onMove).not.toHaveBeenCalled();
  });

  it("lets go when the pointer leaves the picture", () => {
    const onMove = vi.fn();
    const canvas = shown(onMove);

    fireEvent.pointerDown(canvas, at(DESK));
    fireEvent.pointerLeave(canvas);
    fireEvent.pointerUp(canvas, at(room(3)));

    expect(onMove).not.toHaveBeenCalled();
  });

  it("shows a hand over someone who can be picked up", () => {
    const canvas = shown(vi.fn());

    fireEvent.pointerMove(canvas, at(DESK));
    expect(canvas.style.cursor).toBe("grab");
    fireEvent.pointerDown(canvas, at(DESK));
    fireEvent.pointerMove(canvas, at(room(1)));
    expect(canvas.style.cursor).toBe("grabbing");
    fireEvent.pointerUp(canvas, at(room(0)));
    fireEvent.pointerMove(canvas, at({ x: 100, y: 180 }));
    expect(canvas.style.cursor).toBe("default");
  });

  it("picks nobody up when agents cannot be moved", () => {
    const canvas = shown(undefined);

    fireEvent.pointerMove(canvas, at(DESK));

    expect(canvas.style.cursor).toBe("default");
  });

  it("does nothing with a picture that has no size yet", () => {
    const onMove = vi.fn();
    render(<OfficeCanvas agents={[WORKER]} sectorNames={SECTORS} reducedMotion onMove={onMove} />);
    runFrame(0);

    drag(screen.getByRole("img", { name: /office/i }), DESK, room(3));

    expect(onMove).not.toHaveBeenCalled();
  });
});
