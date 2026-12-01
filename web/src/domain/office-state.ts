import type { AgentView } from "./agent-view";
import type { ChatEntry } from "./chat-entry";
import type { PermissionPrompt } from "./permission-prompt";
import { ORCHESTRATOR_ID } from "./orchestrator";

export interface OfficeState {
  readonly agents: readonly AgentView[];
  readonly chat: readonly ChatEntry[];
  // What the user has been asked and has not answered yet.
  readonly permissions: readonly PermissionPrompt[];
  // Null until the server says whether the connector is there.
  readonly connectorOnline: boolean | null;
  // The name on each of the four rooms, in the order of the corners.
  readonly sectors: readonly string[];
}

export const DEFAULT_SECTOR_NAMES: readonly string[] = ["Development", "Inbox", "Documents", "General"];

export function initialOfficeState(): OfficeState {
  return { agents: [{ id: ORCHESTRATOR_ID, status: "idle" }], chat: [], permissions: [], connectorOnline: null, sectors: DEFAULT_SECTOR_NAMES };
}
