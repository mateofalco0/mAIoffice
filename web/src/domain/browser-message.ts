import type { AgentCreateRequested, ChatMessageSent } from "../protocol/messages";

export type BrowserMessage = ChatMessageSent | AgentCreateRequested;
