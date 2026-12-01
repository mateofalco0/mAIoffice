import type {
  AgentCreateRequested,
  AgentsListRequested,
  ChatMessageSent,
  PermissionAnswered,
} from "../protocol/messages";

export type BrowserMessage = 
  | ChatMessageSent
  | AgentCreateRequested
  | AgentsListRequested
  | PermissionAnswered;
