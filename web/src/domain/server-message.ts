import type {
  AgentCreated,
  AgentCreationFailed,
  AgentReplied,
  AgentsListed,
  AgentStatusChanged,
  AgentUsageReported,
  ConnectorStatusChanged,
  PermissionRequested,
  PermissionResolved,
} from "../protocol/messages";

export type ServerMessage =
  | AgentStatusChanged
  | AgentReplied
  | AgentsListed
  | AgentCreated
  | AgentCreationFailed
  | AgentUsageReported
  | PermissionRequested
  | PermissionResolved
  | ConnectorStatusChanged;
