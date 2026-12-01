import type { AgentStatus } from "../protocol/messages";

export interface AgentView {
  readonly id: string;
  readonly status: AgentStatus;
  readonly description?: string;
  readonly totalCostUsd?: number;
  readonly turns?: number;
  // The room the agent works in. The orchestrator has none: it sits in the middle.
  readonly sector?: number;
  // How much of the context window the conversation fills, and how big the window is.
  readonly contextTokens?: number;
  readonly contextWindow?: number;
}
