import type { AgentStatus } from "../protocol/messages";
import { appearanceFor } from "./appearance";
import { COLORS } from "./colors";
import type { Drawing } from "./drawing";
import {
  DESK_HEIGHT,
  DESK_WIDTH,
  DOOR,
  DOORWAY_HALF_GAP,
  OFFICE_HEIGHT,
  PING_PONG_TABLE,
  POOL,
  REST_GATE,
  REST_HEIGHT,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
  doorwayOf,
  isInPool,
  restPlace,
  roomOf,
  sectorAt,
  type Point,
} from "./layout";
import { frameAt, poseFor } from "./pose";
import { isMoving, type Character, type Scene } from "./scene";
import {
  BUBBLE_PALETTE,
  EXCLAMATION,
  SPRITE_HEIGHT,
  SPRITE_WIDTH,
  characterPalette,
  characterSprite,
  type Pose,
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
const PLATE_HEIGHT = 11;
const PLAYER_NAME_CHARS = 8;
const SWIMMER_NAME_CHARS = 6;
const POOL_RIM = 3;
const WATERLINE = 11;
const SWIM_PERIOD_MS = 700;
const LAP_MS = 4000;
const LAP_REACH = 8;
const HOP_MS = 900;
const HOP_HEIGHT = 3;
const BALL_CROSSING_MS = 600;
const BALL_SIZE = 3;
const DROP_BORDER = 2;

type Statuses = ReadonlyMap<string, AgentStatus>;

// The agent being dragged, and where the pointer holds it.
export interface Held extends Point {
  readonly id: string;
}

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

// A strip below the office with a pool and a ping pong table, open to the lobby.
function drawRestArea(drawing: Drawing): void {
  drawing.fillRect(COLORS.restFloor, 0, OFFICE_HEIGHT, SCENE_WIDTH, REST_HEIGHT);
  checker(drawing, COLORS.restFloorAlt, 0, OFFICE_HEIGHT, SCENE_WIDTH, REST_HEIGHT);
  drawing.fillRect(COLORS.restWall, 0, OFFICE_HEIGHT, REST_GATE.left, WALL_THICKNESS);
  drawing.fillRect(COLORS.restWall, REST_GATE.right, OFFICE_HEIGHT, SCENE_WIDTH - REST_GATE.right, WALL_THICKNESS);
  drawing.fillRect(COLORS.poolEdge, POOL.x, POOL.y, POOL.width, POOL.height);
  drawing.fillRect(COLORS.water, POOL.x + POOL_RIM, POOL.y + POOL_RIM, POOL.width - 2 * POOL_RIM, POOL.height - 2 * POOL_RIM);
  const { x, y, width, height } = PING_PONG_TABLE;
  drawing.fillRect(COLORS.pingPongLeg, x + 4, y + height, 3, 8);
  drawing.fillRect(COLORS.pingPongLeg, x + width - 7, y + height, 3, 8);
  drawing.fillRect(COLORS.pingPongTable, x, y, width, height);
  drawing.fillRect(COLORS.pingPongNet, x + width / 2 - 1, y - 2, 2, height + 2);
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
  drawRestArea(drawing);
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

function shortName(name: string, maxChars: number): string {
  return name.length > maxChars ? `${name.slice(0, maxChars)}…` : name;
}

function drawNamePlate(drawing: Drawing, name: string, centre: number, y: number): void {
  const plateWidth = name.length * PIXELS_PER_LETTER + 6;
  drawing.fillRect(COLORS.namePlate, centre - plateWidth / 2, y, plateWidth, PLATE_HEIGHT);
  drawing.drawText(name, COLORS.nameText, centre, y + 2);
}

function drawDesk(drawing: Drawing, character: Character, status: AgentStatus, timeMs: number): void {
  const { x, y } = character.desk;
  drawing.fillRect(COLORS.deskTop, x, y, DESK_WIDTH, 8);
  drawing.fillRect(COLORS.deskFront, x, y + 8, DESK_WIDTH, DESK_HEIGHT - 8);
  drawing.fillRect(COLORS.monitorFrame, x + 2, y - 9, 9, 9);
  drawing.fillRect(screenColor(status, timeMs), x + 3, y - 8, 7, 6);
  drawing.fillRect(COLORS.mug, x + 26, y + 1, 3, 3);
  drawNamePlate(drawing, shortName(character.id, NAME_MAX_CHARS), x + DESK_WIDTH / 2, y + DESK_HEIGHT + 1);
}

function drawPerson(drawing: Drawing, character: Character, pose: Pose, frame: 0 | 1, x: number, y: number): void {
  const palette = characterPalette(appearanceFor(character.id));
  drawing.drawSprite(characterSprite(pose, frame), palette, Math.round(x), Math.round(y), character.facing === "left");
}

function drawCharacter(drawing: Drawing, character: Character, status: AgentStatus, timeMs: number): void {
  const pose = poseFor(isMoving(character), status);
  const period = pose === "walking" ? STRIDE_PERIOD_MS : TYPING_PERIOD_MS;
  drawPerson(drawing, character, pose, frameAt(timeMs, period), character.x, character.y);
}

// Each end of the table hops in its turn, as the ball comes and goes.
function drawPlayer(drawing: Drawing, character: Character, timeMs: number): void {
  const { x } = character;
  const turn = character.facing === "right" ? 0 : Math.PI / 2;
  const hop = timeMs === 0 ? 0 : Math.round(Math.abs(Math.sin((timeMs / HOP_MS) * Math.PI + turn)) * HOP_HEIGHT);
  const y = character.y - hop;
  drawPerson(drawing, character, "idle", 0, x, y);
  const handX = character.facing === "right" ? x + SPRITE_WIDTH - 1 : x - 2;
  drawing.fillRect(COLORS.paddle, handX, y + 9, 3, 4);
  drawNamePlate(drawing, shortName(character.id, PLAYER_NAME_CHARS), x + SPRITE_WIDTH / 2, y - PLATE_HEIGHT - 1);
}

// Whoever is in the pool, still or on its way, shows only from the waist up.
function drawInWater(drawing: Drawing, character: Character, timeMs: number, x: number): void {
  const { y } = character;
  drawPerson(drawing, character, "idle", 0, x, y + frameAt(timeMs, SWIM_PERIOD_MS));
  drawing.fillRect(COLORS.water, x - 2, y + WATERLINE, SPRITE_WIDTH + 4, SPRITE_HEIGHT - WATERLINE + 1);
  drawing.fillRect(COLORS.waterRipple, x - 3, y + WATERLINE, SPRITE_WIDTH + 6, 1);
}

// Swimming to one side and the other and bobbing, in water that hides everything below the waist.
function drawSwimmer(drawing: Drawing, character: Character, timeMs: number): void {
  const { y } = character;
  const lap = Math.sin((timeMs / LAP_MS) * 2 * Math.PI);
  const x = character.x + Math.round(lap * LAP_REACH);
  const facing = Math.cos((timeMs / LAP_MS) * 2 * Math.PI) < 0 ? "left" : "right";
  drawInWater(drawing, { ...character, facing }, timeMs, x);
  drawNamePlate(drawing, shortName(character.id, SWIMMER_NAME_CHARS), x + SPRITE_WIDTH / 2, y + SPRITE_HEIGHT + 2);
}

// Over the net and back, for as long as there is somebody at each end.
function drawBall(drawing: Drawing, timeMs: number): void {
  const phase = (timeMs % (2 * BALL_CROSSING_MS)) / BALL_CROSSING_MS;
  const across = phase <= 1 ? phase : 2 - phase;
  const lift = Math.round(Math.sin(across * Math.PI) * 8);
  const x = PING_PONG_TABLE.x + 2 + Math.round(across * (PING_PONG_TABLE.width - BALL_SIZE - 4));
  drawing.fillRect(COLORS.ball, x, PING_PONG_TABLE.y + 8 - lift, BALL_SIZE, BALL_SIZE);
}

function drawDropTarget(drawing: Drawing, sector: number): void {
  const { x, y, width, height } = roomOf(sector);
  drawing.fillRect(COLORS.dropTarget, x, y, width, DROP_BORDER);
  drawing.fillRect(COLORS.dropTarget, x, y + height - DROP_BORDER, width, DROP_BORDER);
  drawing.fillRect(COLORS.dropTarget, x, y, DROP_BORDER, height);
  drawing.fillRect(COLORS.dropTarget, x + width - DROP_BORDER, y, DROP_BORDER, height);
}

function drawHeld(drawing: Drawing, character: Character, held: Held): void {
  const sector = sectorAt(held);
  if (sector !== null && sector !== character.sector) drawDropTarget(drawing, sector);
  drawPerson(drawing, character, "idle", 0, held.x - SPRITE_WIDTH / 2, held.y - SPRITE_HEIGHT / 2);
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
  held?: Held,
): void {
  const statusOf = (character: Character): AgentStatus => statuses.get(character.id) ?? "idle";
  // Whoever is being dragged is only drawn under the pointer.
  const around = scene.characters.filter((character) => character.id !== held?.id);
  const still = around.filter((character) => !isMoving(character));
  const seated = still.filter((character) => character.spot === null);
  const resting = still.flatMap((character) =>
    character.spot === null ? [] : [{ character, activity: restPlace(character.spot).activity }],
  );
  const walking = around.filter(isMoving);

  drawOffice(drawing, sectorNames);
  // Sitting people go first so their desks hide their legs; walking people pass in front.
  for (const character of seated) drawCharacter(drawing, character, statusOf(character), timeMs);
  for (const character of scene.characters) drawDesk(drawing, character, statusOf(character), timeMs);
  for (const { character, activity } of resting) {
    if (activity === "pool") drawSwimmer(drawing, character, timeMs);
    else if (activity === "pingpong") drawPlayer(drawing, character, timeMs);
    else drawCharacter(drawing, character, statusOf(character), timeMs);
  }
  if (resting.filter(({ activity }) => activity === "pingpong").length > 1) drawBall(drawing, timeMs);
  for (const character of walking) {
    if (isInPool(character)) drawInWater(drawing, character, timeMs, character.x);
    else drawCharacter(drawing, character, statusOf(character), timeMs);
  }
  for (const character of seated) {
    if (statusOf(character) === "waiting_for_input") drawBubble(drawing, character, timeMs);
  }
  const dragged = scene.characters.find((character) => character.id === held?.id);
  if (held !== undefined && dragged !== undefined) drawHeld(drawing, dragged, held);
}
