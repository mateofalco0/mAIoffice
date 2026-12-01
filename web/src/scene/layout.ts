export interface Point {
  readonly x: number;
  readonly y: number;
}

// The room is drawn at this size and scaled up by the page, so every pixel stays a pixel.
export const SCENE_WIDTH = 352;
export const SCENE_HEIGHT = 192;
export const WALL_HEIGHT = 32;
export const DESK_WIDTH = 32;
export const DESK_HEIGHT = 14;
export const MAX_DESKS = 10;
export const CORRIDOR_Y = 122;
export const DOOR: Point = { x: 4, y: 176 };
// The orchestrator sits at the head of the room, facing everyone else.
export const BOSS_DESK: Point = { x: 160, y: 52 };

const DESKS_PER_ROW = 5;
const FIRST_ROW_Y = 100;
const SECOND_ROW_Y = 148;
const FIRST_COLUMN_X = 32;
const COLUMN_SPACING = 64;

export function deskPosition(index: number): Point {
  const slot = index % MAX_DESKS;
  return {
    x: FIRST_COLUMN_X + (slot % DESKS_PER_ROW) * COLUMN_SPACING,
    y: slot < DESKS_PER_ROW ? FIRST_ROW_Y : SECOND_ROW_Y,
  };
}

// Where a character stands so that the desk hides its legs and leaves head and arms showing.
export function seatFor(desk: Point): Point {
  return { x: desk.x + 10, y: desk.y - 12 };
}

// Along the corridor, then up or down the gap beside the desk, so nobody walks through furniture.
export function routeToSeat(desk: Point): Point[] {
  const seat = seatFor(desk);
  const lane = desk.x - 8;
  return [
    { x: DOOR.x, y: CORRIDOR_Y },
    { x: lane, y: CORRIDOR_Y },
    { x: lane, y: seat.y },
    seat,
  ];
}
