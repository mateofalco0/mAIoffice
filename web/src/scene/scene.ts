import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import {
  BOSS_DESK,
  DESKS_PER_ROOM,
  DOOR,
  DESK_HEIGHT,
  DESK_WIDTH,
  deskPosition,
  STROLL_POINTS,
  restPlace,
  routeToBossSeat,
  routeToSeat,
  seatFor,
  strollPoint,
  type Facing,
  type Point,
} from "./layout";
import { SPRITE_HEIGHT, SPRITE_WIDTH } from "./sprites";
import { routeFrom } from "./walkways";

// Who is in the office and which room each works in.
export interface SceneAgent {
  readonly id: string;
  readonly sector: number;
  // It has nothing to do, so it is away from its desk.
  readonly resting?: boolean;
}

export interface Character {
  readonly id: string;
  readonly sector: number;
  readonly desk: Point;
  readonly x: number;
  readonly y: number;
  // The points still to walk through, in order. Empty means it has got where it was going.
  readonly route: readonly Point[];
  readonly facing: Facing;
  // The place it is in while it has nothing to do, and null when it belongs at its desk.
  readonly spot: number | null;
  // The point of the walk around the office it is heading for, while it is out for one.
  readonly leg: number;
  // Called back to work, so it runs.
  readonly hurrying: boolean;
}

export interface Scene {
  readonly characters: readonly Character[];
  // How long since those with nothing to do last changed places.
  readonly sinceTurnMs?: number;
}

const WALK_SPEED_PX_PER_MS = 0.05;
const STROLL_SPEED_PX_PER_MS = 0.045;
// Fast enough to be sitting down before a short task is over.
const RUN_SPEED_PX_PER_MS = 0.15;
// How often those with nothing to do change places.
export const REST_TURN_MS = 20_000;
// The table, the walk and the pool: even one agent alone goes through all of them.
const FEWEST_PLACES_TO_TURN_THROUGH = 4;
// A desk is grabbed by anything of it, from the top of the monitor to the foot of the name plate.
const MONITOR_HEIGHT = 9;
const NAME_PLATE_HEIGHT = 12;

export function emptyScene(): Scene {
  return { characters: [] };
}

export function isMoving(character: Character): boolean {
  return character.route.length > 0;
}

export function syncScene(scene: Scene, agents: readonly SceneAgent[]): Scene {
  return sendToRest(syncMembers(scene, agents), agents);
}

function syncMembers(scene: Scene, agents: readonly SceneAgent[]): Scene {
  // An agent that was dismissed leaves, and one that changed room leaves to come back into the
  // new one, so in both cases its desk is free for the next.
  const staying = scene.characters.filter((character) =>
    agents.some((agent) => agent.id === character.id && agent.sector === character.sector),
  );
  const known = new Set(staying.map((character) => character.id));
  const fresh = agents.filter((agent) => !known.has(agent.id));
  if (fresh.length === 0 && staying.length === scene.characters.length) return scene;
  const taken = staying.map((character) => character.desk);
  const entering = fresh.map((agent): Character => {
    const isBoss = agent.id === ORCHESTRATOR_ID;
    const desk = isBoss ? BOSS_DESK : firstFreeDesk(taken, agent.sector);
    taken.push(desk);
    const route = isBoss ? routeToBossSeat() : routeToSeat(agent.sector, desk);
    return { id: agent.id, sector: agent.sector, desk, x: DOOR.x, y: DOOR.y, route, facing: "right", spot: null, leg: 0, hurrying: false };
  });
  return { ...scene, characters: [...staying, ...entering] };
}

// Sends away those with nothing to do, and calls back those who have something again.
function sendToRest(scene: Scene, agents: readonly SceneAgent[]): Scene {
  const wanted = new Set(
    agents.filter((agent) => agent.resting === true && agent.id !== ORCHESTRATOR_ID).map((agent) => agent.id),
  );
  const taken = new Set(scene.characters.filter((c) => wanted.has(c.id)).map((c) => c.spot));
  const characters = scene.characters.map((character): Character => {
    const wants = wanted.has(character.id);
    if (wants && character.spot === null) {
      const spot = firstFreeSpot(taken);
      taken.add(spot);
      return headFor(character, spot);
    }
    return !wants && character.spot !== null ? callBack(character) : character;
  });
  const same = characters.every((character, index) => character === scene.characters[index]);
  return same ? scene : { ...scene, characters };
}

function headFor(character: Character, spot: number): Character {
  const place = restPlace(spot);
  return { ...character, spot, leg: place.leg, hurrying: false, route: routeFrom(character, place) };
}

function callBack(character: Character): Character {
  return { ...character, spot: null, hurrying: true, route: routeFrom(character, seatFor(character.desk)) };
}

function firstFreeSpot(taken: ReadonlySet<number | null>): number {
  let spot = 0;
  while (taken.has(spot)) spot += 1;
  return spot;
}

function firstFreeDesk(taken: readonly Point[], sector: number): Point {
  const free = Array.from({ length: DESKS_PER_ROOM }, (_, slot) => deskPosition(sector, slot)).find(
    (desk) => !taken.some((other) => other.x === desk.x && other.y === desk.y),
  );
  // Every desk of the room is taken, so the newcomer shares one rather than stand in the aisle.
  return free ?? deskPosition(sector, taken.length);
}

export function advance(scene: Scene, elapsedMs: number): Scene {
  const characters = scene.characters.map((character) => keepStrolling(walk(character, speedOf(character) * elapsedMs)));
  const sinceTurnMs = (scene.sinceTurnMs ?? 0) + elapsedMs;
  if (sinceTurnMs < REST_TURN_MS) return { characters, sinceTurnMs };
  return { characters: takeTurns(characters), sinceTurnMs: 0 };
}

function speedOf(character: Character): number {
  if (character.spot === null) return character.hurrying ? RUN_SPEED_PX_PER_MS : WALK_SPEED_PX_PER_MS;
  return restPlace(character.spot).activity === "stroll" ? STROLL_SPEED_PX_PER_MS : WALK_SPEED_PX_PER_MS;
}

// Whoever is out for a walk sets off for the next point as soon as it reaches one.
function keepStrolling(character: Character): Character {
  if (character.spot === null || isMoving(character) || restPlace(character.spot).activity !== "stroll") {
    return character;
  }
  const leg = (character.leg + 1) % STROLL_POINTS.length;
  return { ...character, leg, route: routeFrom(character, strollPoint(leg)) };
}

// Everyone with nothing to do moves on one place, so the table, the pool and the walk change hands.
function takeTurns(characters: readonly Character[]): Character[] {
  const away = characters
    .flatMap((character) => (character.spot === null ? [] : [{ id: character.id, spot: character.spot }]))
    .sort((a, b) => a.spot - b.spot);
  const places = Math.max(away.length, FEWEST_PLACES_TO_TURN_THROUGH);
  // Places left empty by those called to work are closed up first, or two could end in the same one.
  const spread = away.some(({ spot }) => spot >= places);
  const next = new Map(away.map(({ id, spot }, index) => [id, ((spread ? index : spot) + places - 1) % places] as const));
  return characters.map((character) => {
    const spot = next.get(character.id);
    return spot === undefined || spot === character.spot ? character : headFor(character, spot);
  });
}

// Everyone where they are going at once, for people who asked for less motion.
export function settle(scene: Scene): Scene {
  return {
    ...scene,
    characters: scene.characters.map((character) =>
      arrived({ ...character, ...whereItGoes(character), route: [] }),
    ),
  };
}

function whereItGoes(character: Character): Point {
  if (character.spot === null) return seatFor(character.desk);
  const place = restPlace(character.spot);
  const { x, y } = place.activity === "stroll" ? strollPoint(character.leg) : place;
  return { x, y };
}

function arrived(character: Character): Character {
  const place = character.spot === null ? null : restPlace(character.spot);
  const facing = place === null || place.activity === "stroll" ? character.facing : place.facing;
  return { ...character, hurrying: false, facing };
}

// Covers a distance along the route, going on past any point reached with some of it to spare.
function walk(character: Character, distance: number): Character {
  const target = character.route[0];
  if (target === undefined) return character;
  const dx = target.x - character.x;
  const dy = target.y - character.y;
  const length = Math.hypot(dx, dy);
  const facing = dx > 0 ? "right" : dx < 0 ? "left" : character.facing;
  if (length <= distance) {
    const next = { ...character, x: target.x, y: target.y, route: character.route.slice(1), facing };
    return isMoving(next) ? walk(next, distance - length) : arrived(next);
  }
  const ratio = distance / length;
  return { ...character, x: character.x + dx * ratio, y: character.y + dy * ratio, facing };
}

function isWithin(point: Point, x: number, y: number, width: number, height: number): boolean {
  return point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height;
}

// The agent a pointer is on, by its body first and then by its desk. Chelo cannot be moved.
export function characterAt(scene: Scene, point: Point): Character | null {
  const movable = scene.characters.filter((character) => character.id !== ORCHESTRATOR_ID);
  const byBody = movable.find((c) => isWithin(point, c.x, c.y, SPRITE_WIDTH, SPRITE_HEIGHT));
  const byDesk = movable.find((c) =>
    isWithin(point, c.desk.x, c.desk.y - MONITOR_HEIGHT, DESK_WIDTH, MONITOR_HEIGHT + DESK_HEIGHT + NAME_PLATE_HEIGHT),
  );
  return byBody ?? byDesk ?? null;
}
