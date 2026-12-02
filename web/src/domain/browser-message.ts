import type {
  AgentCreateRequested,
  AgentDismissRequested,
  AgentMoveRequested,
  AgentUpdateRequested,
  AgentsListRequested,
  ChatMessageSent,
  ConversationResetRequested,
  PermissionAnswered,
  SectorRenameRequested,
} from "../protocol/messages";

export type BrowserMessage = 
  | ChatMessageSent
  | AgentCreateRequested
  | AgentDismissRequested
  | AgentMoveRequested
  | AgentUpdateRequested
  | AgentsListRequested
  | ConversationResetRequested
  | PermissionAnswered
  | SectorRenameRequested;
