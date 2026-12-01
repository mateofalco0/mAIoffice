import type { AgentReplied, AgentStatusChanged } from "../protocol/messages";

export type ServerMessage = AgentStatusChanged | AgentReplied;
