import type {
  AgentCreateRequested,
  AgentDismissRequested,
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
  | AgentsListRequested
  | ConversationResetRequested
  | PermissionAnswered
  | SectorRenameRequested;
