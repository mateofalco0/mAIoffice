import type { Drawing } from "./drawing";
import type { Palette, Sprite } from "./sprites";

// The part of a canvas context that is used, so it can be replaced when testing.
export interface Context2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  fillRect(x: number, y: number, width: number, height: number): void;
  fillText(text: string, x: number, y: number): void;
}

const LABEL_FONT = "8px ui-monospace, Menlo, Consolas, monospace";

export class CanvasDrawing implements Drawing {
  constructor(private readonly context: Context2D) {}

  fillRect(color: string, x: number, y: number, width: number, height: number): void {
    this.context.fillStyle = color;
    this.context.fillRect(x, y, width, height);
  }

  drawSprite(sprite: Sprite, palette: Palette, x: number, y: number, flip: boolean): void {
    sprite.forEach((row, rowIndex) => {
      for (let column = 0; column < row.length; column += 1) {
        const color = palette[row.charAt(column)];
        if (color === null || color === undefined) continue;
        const offset = flip ? row.length - 1 - column : column;
        this.fillRect(color, x + offset, y + rowIndex, 1, 1);
      }
    });
  }

  drawText(text: string, color: string, centerX: number, y: number): void {
    this.context.font = LABEL_FONT;
    this.context.textAlign = "center";
    this.context.textBaseline = "top";
    this.context.fillStyle = color;
    this.context.fillText(text, centerX, y);
  }
}
