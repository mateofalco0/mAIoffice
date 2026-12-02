import { DESKS_PER_SECTOR } from "../domain/sectors";
import { SPRITE_WIDTH } from "./sprites";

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
// The rooms and the lobby, and below them the place to rest.
export const OFFICE_HEIGHT = 320;
export const REST_HEIGHT = 104;
export const SCENE_HEIGHT = OFFICE_HEIGHT + REST_HEIGHT;
export const WALL_HEIGHT = 32;
export const DESK_WIDTH = 32;
export const DESK_HEIGHT = 14;
export const DESKS_PER_ROOM = DESKS_PER_SECTOR;
export const ROOM_WIDTH = 184;
export const ROOM_HEIGHT = 116;
export const WALL_THICKNESS = 3;
// How far a doorway reaches above and below its centre.
export const DOORWAY_HALF_GAP = 12;
export const DOOR: Point = { x: 236, y: SCENE_HEIGHT - 16 };
// The way through between the office and the place to rest.
export const REST_GATE = { left: 192, right: 288 } as const;
export const POOL: Room = { x: 4, y: OFFICE_HEIGHT + 4, width: 188, height: 98 };
export const PING_PONG_TABLE: Room = { x: 340, y: OFFICE_HEIGHT + 42, width: 72, height: 24 };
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
// Where people walk along the top of the place to rest.
const REST_WALKWAY_Y = OFFICE_HEIGHT + 4;
// The top of the lobby and the middle of the hall between the rooms, where people walk about.
const LOBBY_TOP_Y = 60;
const HALL_Y = 164;
const HALL_LEFT_END_X = 24;
const HALL_RIGHT_END_X = 440;
const PLAYER_Y = PING_PONG_TABLE.y - 6;
const PLAYER_LEFT_GAP = 18;
const PLAYER_RIGHT_GAP = 6;
const POOL_COLUMNS = 4;
const POOL_ROWS = 3;
const FIRST_SWIMMER: Point = { x: POOL.x + 16, y: POOL.y + 4 };
// Far enough apart for the name under each swimmer.
const SWIMMER_SPACING: Point = { x: 44, y: 31 };

// The corners in order: top left, top right, bottom left, bottom right.
export function roomOf(sector: number): Room {
  return {
    x: isOnTheRight(sector) ? SCENE_WIDTH - ROOM_WIDTH : 0,
    y: sector < 2 ? WALL_HEIGHT : OFFICE_HEIGHT - ROOM_HEIGHT,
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

// The side of the lobby that is walked along to reach a sector's room.
function laneOf(sector: number): number {
  return isOnTheRight(sector) ? LOBBY_LANE_RIGHT_X : LOBBY_LANE_LEFT_X;
}

// Along the lobby to the room's doorway, through it, then beside the desk, so nobody walks
// through furniture.
export function routeToSeat(sector: number, desk: Point): Point[] {
  const seat = seatFor(desk);
  const doorway = doorwayOf(sector);
  const onTheRight = isOnTheRight(sector);
  const lane = laneOf(sector);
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

export type Facing = "left" | "right";

// Inside a sector's room, in the aisle between its two rows of desks.
function visitTo(sector: number): Point {
  return { x: deskPosition(sector, 1).x - LANE_BESIDE_DESK, y: doorwayOf(sector).y };
}

// A walk into every sector and along the hall, point after point and back to the first.
export const STROLL_POINTS: readonly Point[] = [
  visitTo(0),
  visitTo(1),
  { x: HALL_RIGHT_END_X, y: HALL_Y },
  visitTo(3),
  visitTo(2),
  { x: HALL_LEFT_END_X, y: HALL_Y },
];

export function strollPoint(leg: number): Point {
  const point = STROLL_POINTS[leg];
  if (point === undefined) throw new RangeError(`the walk around the office has no point ${String(leg)}`);
  return point;
}

// Somewhere to be when there is nothing to do.
export interface RestPlace extends Point {
  readonly activity: "pingpong" | "pool" | "stroll";
  readonly facing: Facing;
  // For a walk, the point it starts heading for.
  readonly leg: number;
}

const PLAYERS: readonly RestPlace[] = [
  { x: PING_PONG_TABLE.x - PLAYER_LEFT_GAP, y: PLAYER_Y, activity: "pingpong", facing: "right", leg: 0 },
  { x: PING_PONG_TABLE.x + PING_PONG_TABLE.width + PLAYER_RIGHT_GAP, y: PLAYER_Y, activity: "pingpong", facing: "left", leg: 0 },
];
const SWIMMERS: readonly RestPlace[] = Array.from({ length: POOL_COLUMNS * POOL_ROWS }, (_, place) => ({
  x: FIRST_SWIMMER.x + (place % POOL_COLUMNS) * SWIMMER_SPACING.x,
  y: FIRST_SWIMMER.y + Math.floor(place / POOL_COLUMNS) * SWIMMER_SPACING.y,
  activity: "pool",
  facing: "right",
  leg: 0,
}));
// After the table, one goes for a walk and the next for a swim, in turns.
const ELSEWHERE: readonly RestPlace[] = SWIMMERS.flatMap((swimmer, index) => {
  const leg = index % STROLL_POINTS.length;
  return [{ ...strollPoint(leg), activity: "stroll", facing: "right", leg }, swimmer];
});
export const REST_PLACES = PLAYERS.length + ELSEWHERE.length;

// The first two play ping pong. Past the last place, the others are shared.
export function restPlace(index: number): RestPlace {
  const place = PLAYERS[index] ?? ELSEWHERE[(index - PLAYERS.length) % ELSEWHERE.length];
  if (place === undefined) throw new RangeError(`there is no place ${String(index)} to rest in`);
  return place;
}

// Every straight line people walk along. Where two of them meet, one can turn into the other.
export function walkingLines(): Point[][] {
  const toTheDesks = [0, 1, 2, 3].flatMap((sector) =>
    Array.from({ length: DESKS_PER_ROOM }, (_, slot) => routeToSeat(sector, deskPosition(sector, slot))),
  );
  const lanes = [LOBBY_LANE_LEFT_X, LOBBY_LANE_RIGHT_X].map((x) => [{ x, y: LOBBY_TOP_Y }, { x, y: DOOR.y }]);
  const seats = [...PLAYERS, ...SWIMMERS];
  const toTheSeats = seats.map(({ x, y }) => [{ x, y: REST_WALKWAY_Y }, { x, y }]);
  const across = [
    [{ x: LOBBY_LANE_LEFT_X, y: LOBBY_TOP_Y }, { x: LOBBY_LANE_RIGHT_X, y: LOBBY_TOP_Y }],
    [{ x: HALL_LEFT_END_X, y: HALL_Y }, { x: LOBBY_LANE_LEFT_X, y: HALL_Y }],
    [{ x: LOBBY_LANE_RIGHT_X, y: HALL_Y }, { x: HALL_RIGHT_END_X, y: HALL_Y }],
    [{ x: LOBBY_LANE_LEFT_X, y: DOOR.y }, DOOR, { x: LOBBY_LANE_RIGHT_X, y: DOOR.y }],
    // Where it crosses the lanes has to be named, or there would be no turning there.
    [
      { x: Math.min(...seats.map((seat) => seat.x)), y: REST_WALKWAY_Y },
      { x: LOBBY_LANE_LEFT_X, y: REST_WALKWAY_Y },
      { x: LOBBY_LANE_RIGHT_X, y: REST_WALKWAY_Y },
      { x: Math.max(...seats.map((seat) => seat.x)), y: REST_WALKWAY_Y },
    ],
  ];
  return [...toTheDesks, ...lanes, ...toTheSeats, ...across];
}

// Whether somebody there, taken by the middle of its body, is in the water.
export function isInPool(position: Point): boolean {
  const middle = position.x + SPRITE_WIDTH / 2;
  return middle >= POOL.x && middle < POOL.x + POOL.width && position.y >= POOL.y;
}

// The room a point is in, if it is in one.
export function sectorAt(point: Point): number | null {
  const found = [0, 1, 2, 3].find((sector) => {
    const room = roomOf(sector);
    return point.x >= room.x && point.x <= room.x + room.width && point.y >= room.y && point.y <= room.y + room.height;
  });
  return found ?? null;
}
