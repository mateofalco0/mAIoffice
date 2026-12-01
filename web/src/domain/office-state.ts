import type { AgentView } from "./agent-view";
import type { ChatEntry } from "./chat-entry";
import { ORCHESTRATOR_ID } from "./orchestrator";

export interface OfficeState {
  readonly agents: readonly AgentView[];
  readonly chat: readonly ChatEntry[];
}

export function initialOfficeState(): OfficeState {
  return { agents: [{ id: ORCHESTRATOR_ID, status: "idle" }], chat: [] };
}
