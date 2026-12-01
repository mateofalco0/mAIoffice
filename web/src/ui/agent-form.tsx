import { useState, type SyntheticEvent } from "react";
import { validateAgentDraft, type AgentDraft } from "../domain/agent-draft";
import { MODEL_CHOICES } from "../domain/model-choices";
import { DESKS_PER_SECTOR } from "../domain/sectors";
import { parseToolPreset, TOOL_PRESETS, type ToolPresetKey } from "../domain/tool-presets";
import { AppPicker } from "./app-picker";

const TOOL_PRESET_KEYS = Object.keys(TOOL_PRESETS) as ToolPresetKey[];

interface AgentFormProps {
  readonly title: string;
  readonly submitLabel: string;
  readonly initial: AgentDraft;
  // The name is how an agent is found, so one that already exists cannot be renamed.
  readonly nameLocked: boolean;
  readonly canSubmit: boolean;
  // The name of each of the four rooms, and how many desks of each are taken.
  readonly sectors: readonly string[];
  readonly occupancy: readonly number[];
  // The room the agent already sits in, whose desk stays its own even when the room is full.
  readonly ownSector?: number;
  readonly onSubmit: (draft: AgentDraft) => void;
  // Where the form goes back to after submitting. Without it the form keeps what was written.
  readonly resetTo?: () => AgentDraft;
}

export function AgentForm({
  title,
  submitLabel,
  initial,
  nameLocked,
  canSubmit,
  sectors,
  occupancy,
  ownSector,
  onSubmit,
  resetTo,
}: AgentFormProps) {
  const [draft, setDraft] = useState<AgentDraft>(initial);
  const [problems, setProblems] = useState<readonly string[]>([]);
  // A model or a tool list the form has no choice for is kept as one more option.
  const keepsModel = !MODEL_CHOICES.some((choice) => choice.value === initial.model);
  const keepsTools = initial.toolPreset === "current";

  function change(changes: Partial<AgentDraft>): void {
    setDraft((current) => ({ ...current, ...changes }));
  }

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const found = validateAgentDraft(draft);
    setProblems(found);
    if (found.length > 0) return;
    onSubmit(draft);
    if (resetTo !== undefined) setDraft(resetTo());
  }

  return (
    <form aria-label={title} className="agent-form" onSubmit={submit}>
      <label>
        Name
        <input
          value={draft.name}
          readOnly={nameLocked}
          onChange={(event) => { change({ name: event.target.value }); }}
        />
      </label>
      <div className="field">
        <label>
          Description
          <input
            value={draft.description}
            onChange={(event) => { change({ description: event.target.value }); }}
          />
        </label>
        <small>What this agent is for, in one line. Chelo reads this to decide who gets each job.</small>
      </div>
      <label>
        Model
        <select value={draft.model} onChange={(event) => { change({ model: event.target.value }); }}>
          {keepsModel && <option value={initial.model}>{`Keep: ${initial.model}`}</option>}
          {MODEL_CHOICES.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tools
        <select
          value={draft.toolPreset}
          onChange={(event) => {
            change({
              toolPreset: event.target.value === "current" ? "current" : parseToolPreset(event.target.value),
            });
          }}
        >
          {keepsTools && <option value="current">{`Keep: ${initial.currentTools.join(", ")}`}</option>}
          {TOOL_PRESET_KEYS.map((key) => (
            <option key={key} value={key}>
              {TOOL_PRESETS[key].label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Sector
        <select
          value={draft.sector}
          onChange={(event) => { change({ sector: Number(event.target.value) }); }}
        >
          {sectors.map((name, slot) => {
            const taken = occupancy[slot] ?? 0;
            return (
              <option key={slot} value={slot} disabled={taken >= DESKS_PER_SECTOR && slot !== ownSector}>
                {`${name} (${String(taken)} of ${String(DESKS_PER_SECTOR)})`}
              </option>
            );
          })}
        </select>
      </label>
      <label>
        Max turns (optional)
        <input
          type="number"
          min={1}
          value={draft.maxTurns}
          onChange={(event) => { change({ maxTurns: event.target.value }); }}
        />
      </label>
      <div className="field">
        <label>
          Instructions
          <textarea
            value={draft.instructions}
            onChange={(event) => { change({ instructions: event.target.value }); }}
          />
        </label>
        <small>What the agent is told every time it starts a task: its role, how to do the work and what to avoid.</small>
      </div>
      <AppPicker
        chosen={draft.connectors}
        onChange={(connectors) => { change({ connectors }); }}
      />
      <p className="form-note">Every task starts with an empty conversation, which keeps the cost down.</p>
      <ul>
        {problems.map((problem) => (
          <li key={problem} role="alert">
            {problem}
          </li>
        ))}
      </ul>
      <button type="submit" disabled={!canSubmit}>
        {submitLabel}
      </button>
    </form>
  );
}
