import type { ServerMessage } from "../domain/server-message";
import type { AgentStatus, AgentSummary, PermissionOutcome } from "../protocol/messages";

const KNOWN_STATUSES: readonly string[] = ["idle", "working", "waiting_for_input"];
const KNOWN_OUTCOMES: readonly string[] = ["allowed", "denied", "timed_out"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isStatus(value: unknown): value is AgentStatus {
  return typeof value === "string" && KNOWN_STATUSES.includes(value);
}

function isOutcome(value: unknown): value is PermissionOutcome {
  return typeof value === "string" && KNOWN_OUTCOMES.includes(value);
}

function isAgentSummary(value: unknown): value is AgentSummary {
  return isRecord(value) && isText(value.name) && isText(value.description);
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isCount(value: unknown): value is number {
  return isNonNegativeNumber(value) && Number.isInteger(value);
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
  const { type, agent_id: agentId, status, text, agents, agent, name, reason } = parsed;
  const { request_id: requestId, tool_name: toolName, summary, outcome } = parsed;
  if (type === "agent_status_changed" && isText(agentId) && isStatus(status)) {
    return { type, agent_id: agentId, status };
  }
  if (type === "agent_replied" && isText(agentId) && isText(text)) {
    return { type, agent_id: agentId, text };
  }
  if (type === "agents_listed" && Array.isArray(agents) && agents.every(isAgentSummary)) {
    return { type, agents: agents.map(({ name, description }) => ({ name, description })) };
  }
  if (type === "agent_created" && isAgentSummary(agent)) {
    return { type, agent: { name: agent.name, description: agent.description } };
  }
  if (type === "agent_creation_failed" && isText(name) && isText(reason)) {
    return { type, name, reason };
  }
  if (type === "conversation_reset" && isText(agentId)) {
    return { type, agent_id: agentId };
  }
  if (type === "agent_dismissed" && isText(name)) {
    return { type, name };
  }
  if (type === "agent_dismissal_failed" && isText(name) && isText(reason)) {
    return { type, name, reason };
  }
  if (
    type === "permission_requested" &&
    isText(requestId) &&
    isText(agentId) &&
    isText(toolName) &&
    isText(summary)
  ) {
    return { type, request_id: requestId, agent_id: agentId, tool_name: toolName, summary };
  }
  if (type === "connector_status_changed" && typeof parsed.online === "boolean") {
    return { type, online: parsed.online };
  }
  if (type === "permission_resolved" && isText(requestId) && isOutcome(outcome)) {
    return { type, request_id: requestId, outcome };
  }
  if (
    type === "agent_usage_reported" &&
    isText(agentId) &&
    isNonNegativeNumber(parsed.total_cost_usd) &&
    isCount(parsed.turns)
  ) {
    return { type, agent_id: agentId, total_cost_usd: parsed.total_cost_usd, turns: parsed.turns };
  }
  return null;
}
