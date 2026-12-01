import type { AgentView } from "./agent-view";
import type { PermissionOutcome } from "../protocol/messages";
import type { ChatEntry } from "./chat-entry";
import type { OfficeState } from "./office-state";
import { ORCHESTRATOR_ID } from "./orchestrator";
import type { ServerMessage } from "./server-message";

const OUTCOME_TEXT: Record<PermissionOutcome, string> = {
  allowed: "was allowed.",
  denied: "was denied.",
  timed_out: "ran out of time and was denied.",
};

type AgentChange = Partial<Omit<AgentView, "id">>;

function upsertAgent(
  agents: readonly AgentView[],
  id: string,
  change: AgentChange,
): readonly AgentView[] {
  if (!agents.some((agent) => agent.id === id)) return [...agents, { id, status: "idle", ...change }];
  return agents.map((agent) => (agent.id === id ? { ...agent, ...change } : agent));
}

// The spend, turns and context belonged to the conversation that ended, so a new one starts from
// none.
function withoutSpend(agent: AgentView): AgentView {
  return {
    id: agent.id,
    status: "idle",
    ...(agent.description !== undefined && { description: agent.description }),
    ...(agent.sector !== undefined && { sector: agent.sector }),
  };
}

function withEntry(state: OfficeState, entry: ChatEntry): OfficeState {
  return { ...state, chat: [...state.chat, entry] };
}

export function applyServerMessage(state: OfficeState, message: ServerMessage): OfficeState {
  switch (message.type) {
    case "agent_status_changed":
      return {
        ...state,
        agents: upsertAgent(state.agents, message.agent_id, { status: message.status }),
      };
    case "agent_replied":
      return withEntry(
        { ...state, agents: upsertAgent(state.agents, message.agent_id, {}) },
        { author: "agent", agentId: message.agent_id, text: message.text },
      );
    case "agents_listed":
      return {
        ...state,
        agents: message.agents.reduce(
          (agents, listed) =>
            upsertAgent(agents, listed.name, { description: listed.description, sector: listed.sector }),
          state.agents,
        ),
      };
    case "agent_created":
      return withEntry(
        {
          ...state,
          agents: upsertAgent(state.agents, message.agent.name, {
            description: message.agent.description,
            sector: message.agent.sector,
          }),
        },
        { author: "system", agentId: message.agent.name, text: `Agent ${message.agent.name} was created.` },
      );
    case "agent_creation_failed":
      return withEntry(state, {
        author: "system",
        agentId: message.name,
        text: `Agent ${message.name} could not be created: ${message.reason}`,
      });
    case "conversation_reset":
      return withEntry(
        {
          ...state,
          agents: state.agents.map((agent) =>
            agent.id === message.agent_id ? withoutSpend(agent) : agent,
          ),
          permissions: state.permissions.filter((prompt) => prompt.agentId !== message.agent_id),
        },
        { author: "system", agentId: message.agent_id, text: `Started a fresh conversation with ${message.agent_id}.` },
      );
    case "agent_dismissed":
      return withEntry(
        {
          ...state,
          agents: state.agents.filter((agent) => agent.id !== message.name),
          permissions: state.permissions.filter((prompt) => prompt.agentId !== message.name),
        },
        { author: "system", agentId: ORCHESTRATOR_ID, text: `Agent ${message.name} was dismissed.` },
      );
    case "agent_dismissal_failed":
      return withEntry(state, {
        author: "system",
        agentId: message.name,
        text: `Agent ${message.name} could not be dismissed: ${message.reason}`,
      });
    case "sectors_listed":
      return { ...state, sectors: message.names };
    case "connector_status_changed":
      return { ...state, connectorOnline: message.online };
    case "permission_requested":
      if (state.permissions.some((prompt) => prompt.requestId === message.request_id)) return state;
      return {
        ...state,
        permissions: [
          ...state.permissions,
          {
            requestId: message.request_id,
            agentId: message.agent_id,
            toolName: message.tool_name,
            summary: message.summary,
          },
        ],
      };
    case "permission_resolved": {
      const resolved = state.permissions.find((prompt) => prompt.requestId === message.request_id);
      if (resolved === undefined) return state;
      return withEntry(
        {
          ...state,
          permissions: state.permissions.filter((prompt) => prompt !== resolved),
        },
        {
          author: "system",
          agentId: resolved.agentId,
          text: `Permission for ${resolved.toolName} by ${resolved.agentId} ${OUTCOME_TEXT[message.outcome]}`,
        },
      );
    }
    case "agent_usage_reported":
      return {
        ...state,
        agents: upsertAgent(state.agents, message.agent_id, {
          totalCostUsd: message.total_cost_usd,
          turns: message.turns,
          contextTokens: message.context_tokens,
          contextWindow: message.context_window,
        }),
      };
  }
}

export function recordUserMessage(state: OfficeState, agentId: string, text: string): OfficeState {
  return withEntry(state, { author: "user", agentId, text });
}
