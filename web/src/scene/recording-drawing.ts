import type { Drawing } from "./drawing";
import type { Palette, Sprite } from "./sprites";

export type Call =
  | { kind: "rect"; color: string; x: number; y: number; width: number; height: number }
  | { kind: "sprite"; sprite: Sprite; palette: Palette; x: number; y: number; flip: boolean }
  | { kind: "text"; text: string; color: string; x: number; y: number };

// A stand-in for the canvas that writes down what was asked of it, so a drawing can be checked.
export class RecordingDrawing implements Drawing {
  readonly calls: Call[] = [];

  fillRect(color: string, x: number, y: number, width: number, height: number): void {
    this.calls.push({ kind: "rect", color, x, y, width, height });
  }

  drawSprite(sprite: Sprite, palette: Palette, x: number, y: number, flip: boolean): void {
    this.calls.push({ kind: "sprite", sprite, palette, x, y, flip });
  }

  drawText(text: string, color: string, x: number, y: number): void {
    this.calls.push({ kind: "text", text, color, x, y });
  }
}
