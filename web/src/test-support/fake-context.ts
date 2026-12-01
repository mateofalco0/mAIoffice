import type { Context2D } from "../scene/canvas-drawing";

// A canvas context that only remembers what was painted and written.
export class FakeContext implements Context2D {
  fillStyle: string | CanvasGradient | CanvasPattern = "";
  font = "";
  textAlign: CanvasTextAlign = "left";
  textBaseline: CanvasTextBaseline = "alphabetic";
  rects = 0;
  readonly texts: string[] = [];

  fillRect(): void {
    this.rects += 1;
  }

  fillText(text: string): void {
    this.texts.push(text);
  }
}
