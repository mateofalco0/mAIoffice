import { SCENE_HEIGHT, SCENE_WIDTH, type Point } from "./layout";

// Where on the page the picture is shown.
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

// The picture keeps its shape inside its box, so there can be an empty band on two of its sides.
export function toScenePoint(clientX: number, clientY: number, box: Box): Point | null {
  const scale = Math.min(box.width / SCENE_WIDTH, box.height / SCENE_HEIGHT);
  if (scale <= 0) return null;
  return {
    x: (clientX - box.left - (box.width - SCENE_WIDTH * scale) / 2) / scale,
    y: (clientY - box.top - (box.height - SCENE_HEIGHT * scale) / 2) / scale,
  };
}
