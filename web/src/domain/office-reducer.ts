import type { AgentStatus } from "../protocol/messages";
import type { AgentView } from "./agent-view";
import type { OfficeState } from "./office-state";
import type { ServerMessage } from "./server-message";

function withStatus(
  agents: readonly AgentView[],
  id: string,
  status: AgentStatus,
): readonly AgentView[] {
  if (!agents.some((agent) => agent.id === id)) return [...agents, { id, status }];
  return agents.map((agent) => (agent.id === id ? { id, status } : agent));
}

function withAgent(agents: readonly AgentView[], id: string): readonly AgentView[] {
  return agents.some((agent) => agent.id === id) ? agents : [...agents, { id, status: "idle" }];
}

export function applyServerMessage(state: OfficeState, message: ServerMessage): OfficeState {
  switch (message.type) {
    case "agent_status_changed":
      return { ...state, agents: withStatus(state.agents, message.agent_id, message.status) };
    case "agent_replied":
      return {
        agents: withAgent(state.agents, message.agent_id),
        chat: [...state.chat, { author: "agent", agentId: message.agent_id, text: message.text }],
      };
  }
}

export function recordUserMessage(state: OfficeState, agentId: string, text: string): OfficeState {
  return { ...state, chat: [...state.chat, { author: "user", agentId, text }] };
}
