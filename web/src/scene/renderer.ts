import type { AgentStatus } from "../protocol/messages";
import { appearanceFor } from "./appearance";
import { COLORS } from "./colors";
import type { Drawing } from "./drawing";
import {
  DESK_HEIGHT,
  DESK_WIDTH,
  DOOR,
  DOORWAY_HALF_GAP,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
  doorwayOf,
  roomOf,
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
const WINDOWS = 6;
const SECTORS = [0, 1, 2, 3] as const;
const SIGN_OFFSET_Y = 5;
const DOOR_WIDTH = 20;
const DOOR_HEIGHT = 6;

type Statuses = ReadonlyMap<string, AgentStatus>;

function checker(drawing: Drawing, color: string, x: number, y: number, width: number, height: number): void {
  for (let top = 0; top < height; top += TILE) {
    for (let left = 0; left < width; left += TILE) {
      // Counted from the corner of the area, so it looks the same wherever the area starts.
      const isAlternate = (left / TILE + top / TILE) % 2 === 0;
      // The last tile of a row or column is cut short where the area ends, so it never spills over.
      const tileWidth = Math.min(TILE, width - left);
      const tileHeight = Math.min(TILE, height - top);
      if (isAlternate) drawing.fillRect(color, x + left, y + top, tileWidth, tileHeight);
    }
  }
}

// Each room is walled off from the lobby and the hall, except for a doorway to walk through.
function drawPartitions(drawing: Drawing, sector: number): void {
  const room = roomOf(sector);
  const doorway = doorwayOf(sector);
  const wallX = doorway.x === room.x ? room.x : doorway.x - WALL_THICKNESS;
  drawing.fillRect(COLORS.partition, wallX, room.y, WALL_THICKNESS, doorway.y - DOORWAY_HALF_GAP - room.y);
  const below = doorway.y + DOORWAY_HALF_GAP;
  drawing.fillRect(COLORS.partition, wallX, below, WALL_THICKNESS, room.y + room.height - below);
  // The wall facing the hall between the top and the bottom rooms.
  const hallY = room.y === WALL_HEIGHT ? room.y + room.height - WALL_THICKNESS : room.y;
  drawing.fillRect(COLORS.partition, room.x, hallY, room.width, WALL_THICKNESS);
}

function drawSign(drawing: Drawing, sector: number, name: string | undefined): void {
  // A room with no name yet has no sign.
  if (name === undefined) return;
  const room = roomOf(sector);
  const centre = room.x + room.width / 2;
  const plateWidth = name.length * PIXELS_PER_LETTER + 6;
  const y = room.y + SIGN_OFFSET_Y;
  drawing.fillRect(COLORS.namePlate, centre - plateWidth / 2, y, plateWidth, 11);
  drawing.drawText(name, COLORS.nameText, centre, y + 2);
}

// Everything behind the people: the lobby, the four rooms, wall, windows, door and plants.
function drawOffice(drawing: Drawing, sectorNames: readonly string[]): void {
  drawing.fillRect(COLORS.floor, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  checker(drawing, COLORS.floorAlt, 0, WALL_HEIGHT, SCENE_WIDTH, SCENE_HEIGHT - WALL_HEIGHT);
  for (const sector of SECTORS) {
    const room = roomOf(sector);
    drawing.fillRect(COLORS.roomFloors[sector], room.x, room.y, room.width, room.height);
    checker(drawing, COLORS.roomFloorsAlt[sector], room.x, room.y, room.width, room.height);
  }
  drawing.fillRect(COLORS.wall, 0, 0, SCENE_WIDTH, WALL_HEIGHT);
  drawing.fillRect(COLORS.wallShadow, 0, WALL_HEIGHT - 4, SCENE_WIDTH, 4);
  for (let index = 0; index < WINDOWS; index += 1) {
    const x = 24 + index * 80;
    drawing.fillRect(COLORS.windowFrame, x - 2, 4, 48, 20);
    drawing.fillRect(COLORS.window, x, 6, 44, 16);
  }
  for (const sector of SECTORS) drawPartitions(drawing, sector);
  for (const sector of SECTORS) drawSign(drawing, sector, sectorNames[sector]);
  drawing.fillRect(COLORS.doorFrame, DOOR.x - DOOR_WIDTH / 2 - 2, SCENE_HEIGHT - DOOR_HEIGHT - 2, DOOR_WIDTH + 4, DOOR_HEIGHT + 2);
  drawing.fillRect(COLORS.doorLeaf, DOOR.x - DOOR_WIDTH / 2, SCENE_HEIGHT - DOOR_HEIGHT, DOOR_WIDTH, DOOR_HEIGHT);
  drawing.fillRect(COLORS.doorKnob, DOOR.x + DOOR_WIDTH / 2 - 4, SCENE_HEIGHT - 4, 2, 2);
  drawPlant(drawing, 196, 128);
  drawPlant(drawing, 284, 262);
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

export function renderScene(
  drawing: Drawing,
  scene: Scene,
  statuses: Statuses,
  timeMs: number,
  sectorNames: readonly string[],
): void {
  const statusOf = (character: Character): AgentStatus => statuses.get(character.id) ?? "idle";
  const seated = scene.characters.filter((character) => !isMoving(character));
  const walking = scene.characters.filter(isMoving);

  drawOffice(drawing, sectorNames);
  // Sitting people go first so their desks hide their legs; walking people pass in front.
  for (const character of seated) drawCharacter(drawing, character, statusOf(character), timeMs);
  for (const character of scene.characters) drawDesk(drawing, character, statusOf(character), timeMs);
  for (const character of walking) drawCharacter(drawing, character, statusOf(character), timeMs);
  for (const character of seated) {
    if (statusOf(character) === "waiting_for_input") drawBubble(drawing, character, timeMs);
  }
}
