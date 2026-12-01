import { useState } from "react";
import type { AgentView } from "../domain/agent-view";
import { contextLevel, contextPercent, formatTokens } from "../domain/context-gauge";
import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import type { AgentStatus } from "../protocol/messages";
import { Dialog } from "./dialog";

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

function ContextGauge({ agent }: { readonly agent: AgentView }) {
  const percent = contextPercent(agent.contextTokens, agent.contextWindow);
  if (percent === null || agent.contextTokens === undefined || agent.contextWindow === undefined) return null;
  return (
    <>
      <div
        role="meter"
        aria-label={`Context used by ${agent.id}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        data-level={contextLevel(percent)}
        className="context-gauge"
      >
        <span style={{ width: `${String(percent)}%` }} />
      </div>
      <small>{`Context ${String(percent)}% · ${formatTokens(agent.contextTokens)} of ${formatTokens(agent.contextWindow)}`}</small>
    </>
  );
}

interface AgentListProps {
  readonly agents: readonly AgentView[];
  readonly selectedId: string;
  readonly onSelect: (agentId: string) => void;
  readonly onDismiss: (agentId: string) => void;
  readonly onNewConversation: (agentId: string) => void;
  readonly onTeach: (agentId: string) => void;
  // The agents that stay quiet when they finish, and how to change that for one of them.
  readonly mutedAgents: readonly string[];
  readonly onToggleSound: (agentId: string) => void;
  // The name of each room, for saying where an agent works.
  readonly sectors: readonly string[];
  readonly canManage: boolean;
}

export function AgentList({
  agents,
  selectedId,
  onSelect,
  onDismiss,
  onNewConversation,
  onTeach,
  mutedAgents,
  onToggleSound,
  sectors,
  canManage,
}: AgentListProps) {
  // Dismissing cannot be undone, so one click only asks and the answer is given in a window.
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <>
      <ul aria-label="Agents" className="roster-list">
        {agents.map((agent) => {
          const usage = usageLabel(agent);
          const isBoss = agent.id === ORCHESTRATOR_ID;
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
              <span className="agent-state">
                {isBoss && <em>orchestrator</em>} <span>{STATUS_LABELS[agent.status]}</span>
              </span>
              {!isBoss && <small className="agent-sector">{sectors[agent.sector ?? 0]}</small>}
              {agent.description !== undefined && <p className="agent-description">{agent.description}</p>}
              {usage !== null && <small>{usage}</small>}
              <ContextGauge agent={agent} />
              <span className="agent-actions">
                <button
                  type="button"
                  aria-label={`New conversation with ${agent.id}`}
                  disabled={!canManage}
                  onClick={() => {
                    onNewConversation(agent.id);
                  }}
                >
                  New conversation
                </button>
                <button
                  type="button"
                  aria-label={`${mutedAgents.includes(agent.id) ? "Unmute" : "Mute"} sound for ${agent.id}`}
                  aria-pressed={mutedAgents.includes(agent.id)}
                  onClick={() => {
                    onToggleSound(agent.id);
                  }}
                >
                  {mutedAgents.includes(agent.id) ? "Sound off" : "Sound on"}
                </button>
                {!isBoss && (
                  <button
                    type="button"
                    aria-label={`Teach ${agent.id}`}
                    disabled={!canManage}
                    onClick={() => {
                      onTeach(agent.id);
                    }}
                  >
                    Teach
                  </button>
                )}
                {!isBoss && (
                  <button
                    type="button"
                    aria-label={`Dismiss ${agent.id}`}
                    disabled={!canManage}
                    onClick={() => {
                      setConfirming(agent.id);
                    }}
                  >
                    Dismiss
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {confirming !== null && (
        <Dialog
          title={`Dismiss ${confirming}?`}
          onClose={() => {
            setConfirming(null);
          }}
        >
          <p>Delete {confirming} for good? This cannot be undone.</p>
          <div className="dialog-actions">
            <button
              type="button"
              disabled={!canManage}
              onClick={() => {
                setConfirming(null);
                onDismiss(confirming);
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
        </Dialog>
      )}
    </>
  );
}
