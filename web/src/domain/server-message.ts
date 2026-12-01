import type {
  AgentCreated,
  AgentCreationFailed,
  AgentReplied,
  AgentsListed,
  AgentStatusChanged,
  AgentUsageReported,
} from "../protocol/messages";

export type ServerMessage =
  | AgentStatusChanged
  | AgentReplied
  | AgentsListed
  | AgentCreated
  | AgentCreationFailed
  | AgentUsageReported;
