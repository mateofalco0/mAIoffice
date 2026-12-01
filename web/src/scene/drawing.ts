import type { Palette, Sprite } from "./sprites";

// The few things the scene needs from a surface to draw on, so it can be tested without a canvas.
export interface Drawing {
  fillRect(color: string, x: number, y: number, width: number, height: number): void;
  drawSprite(sprite: Sprite, palette: Palette, x: number, y: number, flip: boolean): void;
  drawText(text: string, color: string, centerX: number, y: number): void;
}
