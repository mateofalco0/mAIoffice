import { useState } from "react";
import type { AgentView } from "../domain/agent-view";
import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import type { AgentStatus } from "../protocol/messages";

const STATUS_LABELS: Record<AgentStatus, string> = {
  idle: "Idle",
  working: "Working",
  waiting_for_input: "Waiting for you",
};

const COST_DECIMALS = 3;

// The cost is what Claude Code estimates on this side, not the bill, and the label says so.
function usageLabel(agent: AgentView): string | null {
  if (agent.totalCostUsd === undefined) return null;
  const turns = agent.turns ?? 0;
  const cost = agent.totalCostUsd.toFixed(COST_DECIMALS);
  return `$${cost} estimated · ${String(turns)} ${turns === 1 ? "turn" : "turns"}`;
}

interface AgentListProps {
  readonly agents: readonly AgentView[];
  readonly selectedId: string;
  readonly onSelect: (agentId: string) => void;
  readonly onDismiss: (agentId: string) => void;
  readonly onNewConversation: (agentId: string) => void;
  readonly canManage: boolean;
}

export function AgentList({
  agents,
  selectedId,
  onSelect,
  onDismiss,
  onNewConversation,
  canManage,
}: AgentListProps) {
  // Deleting cannot be undone, so one click only asks and a second one does it.
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <ul aria-label="Agents" className="roster-list">
      {agents.map((agent) => {
        const usage = usageLabel(agent);
        return (
          <li key={agent.id} className="agent" data-status={agent.status}>
            <button
              type="button"
              className="agent-pick"
              aria-pressed={agent.id === selectedId}
              onClick={() => {
                onSelect(agent.id);
              }}
            >
              <span className="dot" aria-hidden="true" />
              <strong>{agent.id}</strong>
            </button>
            {agent.id === ORCHESTRATOR_ID && <em> orchestrator</em>} <span>{STATUS_LABELS[agent.status]}</span>
            {agent.description !== undefined && <div>{agent.description}</div>}
            {usage !== null && <small>{usage}</small>}
            <button
              type="button"
              className="agent-new-conversation"
              aria-label={`New conversation with ${agent.id}`}
              disabled={!canManage}
              onClick={() => {
                onNewConversation(agent.id);
              }}
            >
              New conversation
            </button>
            {agent.id !== ORCHESTRATOR_ID && confirming !== agent.id && (
              <button
                type="button"
                className="agent-dismiss"
                aria-label={`Dismiss ${agent.id}`}
                disabled={!canManage}
                onClick={() => {
                  setConfirming(agent.id);
                }}
              >
                Dismiss
              </button>
            )}
            {confirming === agent.id && (
              <div role="group" className="agent-confirm" aria-label={`Dismiss ${agent.id}?`}>
                <p>Delete {agent.id} for good? This cannot be undone.</p>
                <button
                  type="button"
                  disabled={!canManage}
                  onClick={() => {
                    setConfirming(null);
                    onDismiss(agent.id);
                  }}
                >
                  Yes, delete it
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
