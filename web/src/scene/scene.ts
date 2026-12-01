import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import {
  BOSS_DESK,
  DESKS_PER_ROOM,
  DOOR,
  deskPosition,
  routeToBossSeat,
  routeToSeat,
  seatFor,
  type Point,
} from "./layout";

export type Facing = "left" | "right";

// Who is in the office and which room each works in.
export interface SceneAgent {
  readonly id: string;
  readonly sector: number;
}

export interface Character {
  readonly id: string;
  readonly sector: number;
  readonly desk: Point;
  readonly x: number;
  readonly y: number;
  // The points still to walk through, in order. Empty means sitting at the desk.
  readonly route: readonly Point[];
  readonly facing: Facing;
}

export interface Scene {
  readonly characters: readonly Character[];
}

const WALK_SPEED_PX_PER_MS = 0.05;

export function emptyScene(): Scene {
  return { characters: [] };
}

export function isMoving(character: Character): boolean {
  return character.route.length > 0;
}

export function syncScene(scene: Scene, agents: readonly SceneAgent[]): Scene {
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
    return { id: agent.id, sector: agent.sector, desk, x: DOOR.x, y: DOOR.y, route, facing: "right" };
  });
  return { characters: [...staying, ...entering] };
}

function firstFreeDesk(taken: readonly Point[], sector: number): Point {
  const free = Array.from({ length: DESKS_PER_ROOM }, (_, slot) => deskPosition(sector, slot)).find(
    (desk) => !taken.some((other) => other.x === desk.x && other.y === desk.y),
  );
  // Every desk of the room is taken, so the newcomer shares one rather than stand in the aisle.
  return free ?? deskPosition(sector, taken.length);
}

export function advance(scene: Scene, elapsedMs: number): Scene {
  return { ...scene, characters: scene.characters.map((c) => walk(c, elapsedMs)) };
}

// Everyone at their desk at once, for people who asked for less motion.
export function settle(scene: Scene): Scene {
  return {
    ...scene,
    characters: scene.characters.map((character) => ({
      ...character,
      ...seatFor(character.desk),
      route: [],
    })),
  };
}

function walk(character: Character, elapsedMs: number): Character {
  const target = character.route[0];
  if (target === undefined) return character;
  const dx = target.x - character.x;
  const dy = target.y - character.y;
  const distance = Math.hypot(dx, dy);
  const step = WALK_SPEED_PX_PER_MS * elapsedMs;
  const facing = dx > 0 ? "right" : dx < 0 ? "left" : character.facing;
  if (distance <= step) {
    return { ...character, x: target.x, y: target.y, route: character.route.slice(1), facing };
  }
  const ratio = step / distance;
  return { ...character, x: character.x + dx * ratio, y: character.y + dy * ratio, facing };
}
