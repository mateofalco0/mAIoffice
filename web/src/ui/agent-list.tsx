import type { AgentView } from "../domain/agent-view";
import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import type { AgentStatus } from "../protocol/messages";

const STATUS_LABELS: Record<AgentStatus, string> = {
  idle: "Idle",
  working: "Working",
  waiting_for_input: "Waiting for you",
};

export function AgentList({ agents }: { agents: readonly AgentView[] }) {
  return (
    <ul aria-label="Agents">
      {agents.map((agent) => (
        <li key={agent.id}>
          <strong>{agent.id}</strong>
          {agent.id === ORCHESTRATOR_ID && <em> orchestrator</em>} <span>{STATUS_LABELS[agent.status]}</span>
        </li>
      ))}
    </ul>
  );
}
