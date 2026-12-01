import type { AgentCreateRequested, AgentsListRequested, ChatMessageSent } from "../protocol/messages";

export type BrowserMessage = ChatMessageSent | AgentCreateRequested | AgentsListRequested;
