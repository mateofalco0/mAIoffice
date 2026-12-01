import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import { BOSS_DESK, DOOR, deskPosition, routeToSeat, seatFor, type Point } from "./layout";

export type Facing = "left" | "right";

export interface Character {
  readonly id: string;
  readonly desk: Point;
  readonly x: number;
  readonly y: number;
  // The points still to walk through, in order. Empty means sitting at the desk.
  readonly route: readonly Point[];
  readonly facing: Facing;
}

export interface Scene {
  readonly characters: readonly Character[];
  // How many agents other than the orchestrator have come in, which decides the next desk.
  readonly arrivals: number;
}

const WALK_SPEED_PX_PER_MS = 0.05;

export function emptyScene(): Scene {
  return { characters: [], arrivals: 0 };
}

export function isMoving(character: Character): boolean {
  return character.route.length > 0;
}

export function syncScene(scene: Scene, agentIds: readonly string[]): Scene {
  const known = new Set(scene.characters.map((character) => character.id));
  const fresh = agentIds.filter((id) => !known.has(id));
  if (fresh.length === 0) return scene;
  let arrivals = scene.arrivals;
  const entering = fresh.map((id): Character => {
    const desk = id === ORCHESTRATOR_ID ? BOSS_DESK : deskPosition(arrivals++);
    return { id, desk, x: DOOR.x, y: DOOR.y, route: routeToSeat(desk), facing: "right" };
  });
  return { characters: [...scene.characters, ...entering], arrivals };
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
