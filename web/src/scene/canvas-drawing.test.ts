import { describe, expect, it } from "vitest";
import { CanvasDrawing, type Context2D } from "./canvas-drawing";

class FakeContext implements Context2D {
  fillStyle: string | CanvasGradient | CanvasPattern = "";
  font = "";
  textAlign: CanvasTextAlign = "left";
  textBaseline: CanvasTextBaseline = "alphabetic";
  readonly painted: { color: string; x: number; y: number; width: number; height: number }[] = [];
  readonly written: { text: string; x: number; y: number; color: string }[] = [];

  private color(): string {
    return typeof this.fillStyle === "string" ? this.fillStyle : "";
  }

  fillRect(x: number, y: number, width: number, height: number): void {
    this.painted.push({ color: this.color(), x, y, width, height });
  }

  fillText(text: string, x: number, y: number): void {
    this.written.push({ text, x, y, color: this.color() });
  }
}

const PALETTE = { ".": null, a: "#111111", b: "#222222" } as const;

describe("CanvasDrawing", () => {
  it("fills a rectangle in the given colour", () => {
    const context = new FakeContext();

    new CanvasDrawing(context).fillRect("#abcdef", 1, 2, 3, 4);

    expect(context.painted).toEqual([{ color: "#abcdef", x: 1, y: 2, width: 3, height: 4 }]);
  });

  it("paints a sprite one pixel at a time and leaves the empty ones alone", () => {
    const context = new FakeContext();

    new CanvasDrawing(context).drawSprite(["a.b"], PALETTE, 10, 20, false);

    expect(context.painted).toEqual([
      { color: "#111111", x: 10, y: 20, width: 1, height: 1 },
      { color: "#222222", x: 12, y: 20, width: 1, height: 1 },
    ]);
  });

  it("mirrors a sprite that faces the other way", () => {
    const context = new FakeContext();

    new CanvasDrawing(context).drawSprite(["ab."], PALETTE, 10, 0, true);

    expect(context.painted.map((pixel) => [pixel.color, pixel.x])).toEqual([
      ["#111111", 12],
      ["#222222", 11],
    ]);
  });

  it("ignores a letter the palette does not know", () => {
    const context = new FakeContext();

    new CanvasDrawing(context).drawSprite(["?a"], PALETTE, 0, 0, false);

    expect(context.painted).toHaveLength(1);
  });

  it("writes text centred on a point in a small pixel-friendly font", () => {
    const context = new FakeContext();

    new CanvasDrawing(context).drawText("mailer", "#123456", 50, 60);

    expect(context.written).toEqual([{ text: "mailer", x: 50, y: 60, color: "#123456" }]);
    expect(context.textAlign).toBe("center");
    expect(context.font).toContain("monospace");
  });
});
