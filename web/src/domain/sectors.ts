import type { AgentView } from "./agent-view";
import { ORCHESTRATOR_ID } from "./orchestrator";

export const SECTOR_COUNT = 4;
// The five agents of the cheloassistant flow: context, spec-writer, builder, reviewer, approver.
// Each room is drawn with this many desks.
export const DESKS_PER_SECTOR = 5;

// How many desks are taken in each sector. Chelo sits in the middle, so is in none of them.
export function occupancyOf(agents: readonly AgentView[]): number[] {
  const workers = agents.filter((agent) => agent.id !== ORCHESTRATOR_ID);
  // An agent nobody placed in a room works in the first one.
  return Array.from(
    { length: SECTOR_COUNT },
    (_, slot) => workers.filter((agent) => (agent.sector ?? 0) === slot).length,
  );
}

export function firstFreeSector(occupancy: readonly number[]): number {
  const free = occupancy.findIndex((taken) => taken < DESKS_PER_SECTOR);
  return Math.max(free, 0);
}
