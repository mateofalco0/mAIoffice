import { DESKS_PER_SECTOR } from "../domain/sectors";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Room {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

// The office is drawn at this size and scaled up by the page, so every pixel stays a pixel.
export const SCENE_WIDTH = 480;
export const SCENE_HEIGHT = 320;
export const WALL_HEIGHT = 32;
export const DESK_WIDTH = 32;
export const DESK_HEIGHT = 14;
export const DESKS_PER_ROOM = DESKS_PER_SECTOR;
export const ROOM_WIDTH = 184;
export const ROOM_HEIGHT = 116;
export const WALL_THICKNESS = 3;
// How far a doorway reaches above and below its centre.
export const DOORWAY_HALF_GAP = 12;
export const DOOR: Point = { x: 236, y: 304 };
// Chelo sits in the lobby in the middle, with a room in every corner around it.
export const BOSS_DESK: Point = { x: 224, y: 168 };

const FIRST_DESK_X = 16;
const DESK_COLUMN_SPACING = 56;
const FIRST_DESK_ROW_Y = 30;
const SECOND_DESK_ROW_Y = 78;
// The doorway is level with the gap between the two rows of desks, so nobody walks through one.
const DOORWAY_OFFSET_Y = 61;
const LOBBY_LANE_LEFT_X = 200;
const LOBBY_LANE_RIGHT_X = 280;
const STEP_INSIDE = 8;
const LANE_BESIDE_DESK = 8;
// Three desks in the front row and the rest behind them.
const COLUMNS = 3;

// The corners in order: top left, top right, bottom left, bottom right.
export function roomOf(sector: number): Room {
  return {
    x: isOnTheRight(sector) ? SCENE_WIDTH - ROOM_WIDTH : 0,
    y: sector < 2 ? WALL_HEIGHT : SCENE_HEIGHT - ROOM_HEIGHT,
    width: ROOM_WIDTH,
    height: ROOM_HEIGHT,
  };
}

function isOnTheRight(sector: number): boolean {
  return sector % 2 === 1;
}

// A gap in the wall that faces the lobby.
export function doorwayOf(sector: number): Point {
  const room = roomOf(sector);
  return {
    x: isOnTheRight(sector) ? room.x : room.x + room.width,
    y: room.y + DOORWAY_OFFSET_Y,
  };
}

export function deskPosition(sector: number, slot: number): Point {
  const room = roomOf(sector);
  const place = slot % DESKS_PER_ROOM;
  return {
    x: room.x + FIRST_DESK_X + (place % COLUMNS) * DESK_COLUMN_SPACING,
    y: room.y + (place < COLUMNS ? FIRST_DESK_ROW_Y : SECOND_DESK_ROW_Y),
  };
}

// Where a character stands so that the desk hides its legs and leaves head and arms showing.
export function seatFor(desk: Point): Point {
  return { x: desk.x + 10, y: desk.y - 12 };
}

// Along the lobby to the room's doorway, through it, then beside the desk, so nobody walks
// through furniture.
export function routeToSeat(sector: number, desk: Point): Point[] {
  const seat = seatFor(desk);
  const doorway = doorwayOf(sector);
  const onTheRight = isOnTheRight(sector);
  const lane = onTheRight ? LOBBY_LANE_RIGHT_X : LOBBY_LANE_LEFT_X;
  const inside = doorway.x + (onTheRight ? STEP_INSIDE : -STEP_INSIDE);
  const besideDesk = desk.x - LANE_BESIDE_DESK;
  return [
    { x: lane, y: DOOR.y },
    { x: lane, y: doorway.y },
    { x: inside, y: doorway.y },
    { x: besideDesk, y: doorway.y },
    { x: besideDesk, y: seat.y },
    seat,
  ];
}

// Straight up the middle of the lobby.
export function routeToBossSeat(): Point[] {
  const seat = seatFor(BOSS_DESK);
  return [{ x: seat.x, y: DOOR.y }, seat];
}
