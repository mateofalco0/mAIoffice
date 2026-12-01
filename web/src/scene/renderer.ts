import type { AgentStatus } from "../protocol/messages";
import { appearanceFor } from "./appearance";
import { COLORS } from "./colors";
import type { Drawing } from "./drawing";
import {
  DESK_HEIGHT,
  DESK_WIDTH,
  DOOR,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  WALL_HEIGHT,
} from "./layout";
import { frameAt, poseFor } from "./pose";
import { isMoving, type Character, type Scene } from "./scene";
import {
  BUBBLE_PALETTE,
  EXCLAMATION,
  characterPalette,
  characterSprite,
} from "./sprites";

const TILE = 16;
const NAME_MAX_CHARS = 12;
// The 8px label font is about this wide per letter, which is what the plate is sized from.
const PIXELS_PER_LETTER = 5;
const TYPING_PERIOD_MS = 250;
const STRIDE_PERIOD_MS = 200;
const BOUNCE_PERIOD_MS = 500;
const WINDOWS = 4;

type Statuses = ReadonlyMap<string, AgentStatus>;

// Everything behind the people: carpet, wall, windows, door and plants.
function drawRoom(drawing: Drawing): void {
  drawing.fillRect(COLORS.floor, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  for (let y = WALL_HEIGHT; y < SCENE_HEIGHT; y += TILE) {
    for (let x = 0; x < SCENE_WIDTH; x += TILE) {
      if ((x + y) / TILE % 2 === 0) drawing.fillRect(COLORS.floorAlt, x, y, TILE, TILE);
    }
  }
  drawing.fillRect(COLORS.wall, 0, 0, SCENE_WIDTH, WALL_HEIGHT);
  drawing.fillRect(COLORS.wallShadow, 0, WALL_HEIGHT - 4, SCENE_WIDTH, 4);
  for (let index = 0; index < WINDOWS; index += 1) {
    const x = 24 + index * 80;
    drawing.fillRect(COLORS.windowFrame, x - 2, 4, 48, 20);
    drawing.fillRect(COLORS.window, x, 6, 44, 16);
  }
  drawing.fillRect(COLORS.doorFrame, 0, DOOR.y - 10, 12, 28);
  drawing.fillRect(COLORS.doorLeaf, 0, DOOR.y - 8, 10, 24);
  drawing.fillRect(COLORS.doorKnob, 7, DOOR.y + 4, 2, 2);
  drawPlant(drawing, 326, 150);
  drawPlant(drawing, 8, 40);
}

function drawPlant(drawing: Drawing, x: number, y: number): void {
  drawing.fillRect(COLORS.plantLeaf, x - 4, y - 14, 16, 10);
  drawing.fillRect(COLORS.plantLeaf, x, y - 20, 8, 8);
  drawing.fillRect(COLORS.plantPot, x, y - 4, 8, 8);
}

function screenColor(status: AgentStatus, timeMs: number): string {
  if (status === "working") {
    return frameAt(timeMs, TYPING_PERIOD_MS) === 0 ? COLORS.screenWorking : COLORS.screenWorkingAlt;
  }
  return status === "waiting_for_input" ? COLORS.screenWaiting : COLORS.screenOff;
}

function shortName(name: string): string {
  return name.length > NAME_MAX_CHARS ? `${name.slice(0, NAME_MAX_CHARS)}…` : name;
}

function drawDesk(drawing: Drawing, character: Character, status: AgentStatus, timeMs: number): void {
  const { x, y } = character.desk;
  drawing.fillRect(COLORS.deskTop, x, y, DESK_WIDTH, 8);
  drawing.fillRect(COLORS.deskFront, x, y + 8, DESK_WIDTH, DESK_HEIGHT - 8);
  drawing.fillRect(COLORS.monitorFrame, x + 2, y - 9, 9, 9);
  drawing.fillRect(screenColor(status, timeMs), x + 3, y - 8, 7, 6);
  drawing.fillRect(COLORS.mug, x + 26, y + 1, 3, 3);
  const name = shortName(character.id);
  const plateWidth = name.length * PIXELS_PER_LETTER + 6;
  const centre = x + DESK_WIDTH / 2;
  drawing.fillRect(COLORS.namePlate, centre - plateWidth / 2, y + DESK_HEIGHT + 1, plateWidth, 11);
  drawing.drawText(name, COLORS.nameText, centre, y + DESK_HEIGHT + 3);
}

function drawCharacter(drawing: Drawing, character: Character, status: AgentStatus, timeMs: number): void {
  const pose = poseFor(isMoving(character), status);
  const period = pose === "walking" ? STRIDE_PERIOD_MS : TYPING_PERIOD_MS;
  const sprite = characterSprite(pose, frameAt(timeMs, period));
  const palette = characterPalette(appearanceFor(character.id));
  drawing.drawSprite(sprite, palette, Math.round(character.x), Math.round(character.y), character.facing === "left");
}

function drawBubble(drawing: Drawing, character: Character, timeMs: number): void {
  const bounce = frameAt(timeMs, BOUNCE_PERIOD_MS);
  drawing.drawSprite(EXCLAMATION, BUBBLE_PALETTE, Math.round(character.x) + 2, Math.round(character.y) - 11 - bounce, false);
}

export function renderScene(drawing: Drawing, scene: Scene, statuses: Statuses, timeMs: number): void {
  const statusOf = (character: Character): AgentStatus => statuses.get(character.id) ?? "idle";
  const seated = scene.characters.filter((character) => !isMoving(character));
  const walking = scene.characters.filter(isMoving);

  drawRoom(drawing);
  // Sitting people go first so their desks hide their legs; walking people pass in front.
  for (const character of seated) drawCharacter(drawing, character, statusOf(character), timeMs);
  for (const character of scene.characters) drawDesk(drawing, character, statusOf(character), timeMs);
  for (const character of walking) drawCharacter(drawing, character, statusOf(character), timeMs);
  for (const character of seated) {
    if (statusOf(character) === "waiting_for_input") drawBubble(drawing, character, timeMs);
  }
}
