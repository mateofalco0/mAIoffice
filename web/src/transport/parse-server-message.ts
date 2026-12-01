import type { AgentStatus } from "../protocol/messages";
import type { ServerMessage } from "../domain/server-message";

const KNOWN_STATUSES: readonly string[] = ["idle", "working", "waiting_for_input"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isStatus(value: unknown): value is AgentStatus {
  return typeof value === "string" && KNOWN_STATUSES.includes(value);
}

// The server already validated the message, but a page must not trust what arrives over the wire.
export function parseServerMessage(raw: string): ServerMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const { type, agent_id: agentId, status, text } = parsed;
  if (type === "agent_status_changed" && isText(agentId) && isStatus(status)) {
    return { type, agent_id: agentId, status };
  }
  if (type === "agent_replied" && isText(agentId) && isText(text)) {
    return { type, agent_id: agentId, text };
  }
  return null;
}
