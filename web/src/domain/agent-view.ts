import type { AgentStatus } from "../protocol/messages";

export interface AgentView {
  readonly id: string;
  readonly status: AgentStatus;
}
