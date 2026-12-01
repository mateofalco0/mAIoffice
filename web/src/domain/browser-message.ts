import type {
  AgentCreateRequested,
  AgentDismissRequested,
  AgentsListRequested,
  ChatMessageSent,
  ConversationResetRequested,
  PermissionAnswered,
} from "../protocol/messages";

export type BrowserMessage = 
  | ChatMessageSent
  | AgentCreateRequested
  | AgentDismissRequested
  | AgentsListRequested
  | ConversationResetRequested
  | PermissionAnswered;
