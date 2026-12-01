import type {
  AgentCreateRequested,
  AgentDismissRequested,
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
  | AgentUpdateRequested
  | AgentsListRequested
  | ConversationResetRequested
  | PermissionAnswered
  | SectorRenameRequested;
