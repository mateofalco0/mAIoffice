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

const SECTOR_COUNT = 4;

function isSector(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < SECTOR_COUNT;
}

// What the connector says about an agent, before the page fills in what it left out.
interface ListedAgent {
  readonly name: string;
  readonly description: string;
  readonly sector?: number;
  readonly model?: string;
  readonly tools?: readonly string[];
  readonly instructions?: string;
  readonly max_turns?: number | null;
  readonly connectors?: AgentSummary["connectors"];
}

function isAgentSummary(value: unknown): value is ListedAgent {
  return (
    isRecord(value) &&
    isText(value.name) &&
    isText(value.description) &&
    (value.sector === undefined || isSector(value.sector)) &&
    (value.model === undefined || typeof value.model === "string") &&
    (value.tools === undefined || isTextList(value.tools)) &&
    (value.instructions === undefined || typeof value.instructions === "string") &&
    (value.max_turns === undefined || value.max_turns === null || isPositiveCount(value.max_turns)) &&
    (value.connectors === undefined || isApps(value.connectors))
  );
}

// An agent the connector never placed in a room works in the first one.
function toSummary(listed: ListedAgent): AgentSummary {
  return {
    name: listed.name,
    description: listed.description,
    sector: listed.sector ?? 0,
    model: listed.model ?? "",
    tools: [...(listed.tools ?? [])],
    instructions: listed.instructions ?? "",
    max_turns: listed.max_turns ?? null,
    connectors: listed.connectors ?? [],
  };
}

function isSectorNames(value: readonly unknown[]): value is [string, string, string, string] {
  return value.length === SECTOR_COUNT && value.every(isText);
}

const KNOWN_APPS: readonly string[] = ["gmail", "google-drive", "google-docs", "google-sheets"];

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isApps(value: unknown): value is AgentSummary["connectors"] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && KNOWN_APPS.includes(item));
}

function isPositiveCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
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
    return { type, agents: agents.map(toSummary) };
  }
  if (type === "agent_created" && isAgentSummary(agent)) {
    return { type, agent: toSummary(agent) };
  }
  if (type === "agent_creation_failed" && isText(name) && isText(reason)) {
    return { type, name, reason };
  }
  if (type === "sectors_listed" && Array.isArray(parsed.names) && isSectorNames(parsed.names)) {
    return { type, names: parsed.names };
  }
  if (type === "conversation_reset" && isText(agentId)) {
    return { type, agent_id: agentId };
  }
  if (type === "agent_updated" && isAgentSummary(agent)) {
    return { type, agent: toSummary(agent) };
  }
  if (type === "agent_update_failed" && isText(name) && isText(reason)) {
    return { type, name, reason };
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
    isCount(parsed.turns) &&
    (parsed.context_tokens === undefined || isCount(parsed.context_tokens)) &&
    (parsed.context_window === undefined || isCount(parsed.context_window))
  ) {
    return {
      type,
      agent_id: agentId,
      total_cost_usd: parsed.total_cost_usd,
      turns: parsed.turns,
      context_tokens: parsed.context_tokens ?? 0,
      context_window: parsed.context_window ?? 0,
    };
  }
  return null;
}
