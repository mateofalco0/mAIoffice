import type {
  AgentCreated,
  AgentCreationFailed,
  AgentDismissalFailed,
  AgentDismissed,
  AgentReplied,
  AgentsListed,
  AgentStatusChanged,
  AgentUpdateFailed,
  AgentUpdated,
  AgentUsageReported,
  ConnectorStatusChanged,
  ConversationReset,
  PermissionRequested,
  PermissionResolved,
  SectorsListed,
} from "../protocol/messages";

export type ServerMessage =
  | AgentStatusChanged
  | AgentReplied
  | AgentsListed
  | AgentCreated
  | AgentCreationFailed
  | AgentDismissed
  | AgentDismissalFailed
  | AgentUpdated
  | AgentUpdateFailed
  | AgentUsageReported
  | PermissionRequested
  | PermissionResolved
  | ConversationReset
  | SectorsListed
  | ConnectorStatusChanged;
