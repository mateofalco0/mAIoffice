import type { AgentStatus } from "../protocol/messages";

export interface AgentView {
  readonly id: string;
  readonly status: AgentStatus;
  readonly description?: string;
  readonly totalCostUsd?: number;
  readonly turns?: number;
}
