import type { AgentView } from "./agent-view";
import type { PermissionOutcome } from "../protocol/messages";
import type { ChatEntry } from "./chat-entry";
import type { OfficeState } from "./office-state";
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
          (agents, listed) => upsertAgent(agents, listed.name, { description: listed.description }),
          state.agents,
        ),
      };
    case "agent_created":
      return withEntry(
        {
          ...state,
          agents: upsertAgent(state.agents, message.agent.name, {
            description: message.agent.description,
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
        }),
      };
  }
}

export function recordUserMessage(state: OfficeState, agentId: string, text: string): OfficeState {
  return withEntry(state, { author: "user", agentId, text });
}
