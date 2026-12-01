import type {
  AgentCreated,
  AgentCreationFailed,
  AgentDismissalFailed,
  AgentDismissed,
  AgentReplied,
  AgentsListed,
  AgentStatusChanged,
  AgentUsageReported,
  ConnectorStatusChanged,
  ConversationReset,
  PermissionRequested,
  PermissionResolved,
} from "../protocol/messages";

export type ServerMessage =
  | AgentStatusChanged
  | AgentReplied
  | AgentsListed
  | AgentCreated
  | AgentCreationFailed
  | AgentDismissed
  | AgentDismissalFailed
  | AgentUsageReported
  | PermissionRequested
  | PermissionResolved
  | ConversationReset
  | ConnectorStatusChanged;
