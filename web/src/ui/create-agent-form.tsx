import { useState, type SyntheticEvent } from "react";
import { emptyDraft, toCreateRequest, validateAgentDraft, type AgentDraft } from "../domain/agent-draft";
import { DESKS_PER_SECTOR, firstFreeSector } from "../domain/sectors";
import { MODEL_CHOICES } from "../domain/model-choices";
import { parseToolPreset, TOOL_PRESETS, type ToolPresetKey } from "../domain/tool-presets";
import type { AgentCreateRequested } from "../protocol/messages";

interface CreateAgentFormProps {
  readonly canCreate: boolean;
  readonly onCreate: (request: AgentCreateRequested) => void;
  // The name of each of the four rooms, and how many desks of each are taken.
  readonly sectors: readonly string[];
  readonly occupancy: readonly number[];
}

const TOOL_PRESET_KEYS = Object.keys(TOOL_PRESETS) as ToolPresetKey[];

export function CreateAgentForm({ canCreate, onCreate, sectors, occupancy }: CreateAgentFormProps) {
  const [draft, setDraft] = useState<AgentDraft>(() => ({
    ...emptyDraft(),
    sector: firstFreeSector(occupancy),
  }));
  const [problems, setProblems] = useState<readonly string[]>([]);

  function change(changes: Partial<AgentDraft>): void {
    setDraft((current) => ({ ...current, ...changes }));
  }

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const found = validateAgentDraft(draft);
    setProblems(found);
    if (found.length > 0) return;
    onCreate(toCreateRequest(draft));
    setDraft({ ...emptyDraft(), sector: firstFreeSector(occupancy) });
  }

  return (
    <form aria-label="Create agent" className="agent-form" onSubmit={submit}>
      <label>
        Name
        <input value={draft.name} onChange={(event) => { change({ name: event.target.value }); }} />
      </label>
      <label>
        Description
        <input
          value={draft.description}
          onChange={(event) => { change({ description: event.target.value }); }}
        />
      </label>
      <label>
        Model
        <select value={draft.model} onChange={(event) => { change({ model: event.target.value }); }}>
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
          onChange={(event) => { change({ toolPreset: parseToolPreset(event.target.value) }); }}
        >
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
              <option key={slot} value={slot} disabled={taken >= DESKS_PER_SECTOR}>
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
      <label>
        Instructions
        <textarea
          value={draft.instructions}
          onChange={(event) => { change({ instructions: event.target.value }); }}
        />
      </label>
      <div className="check">
        <label>
          <input
            type="checkbox"
            checked={draft.connectors}
            onChange={(event) => { change({ connectors: event.target.checked }); }}
          />
          Connected apps (Gmail, Drive)
        </label>
        <small>Costs context in every session, so turn it on only for agents that need those apps.</small>
      </div>
      <div className="check">
        <label>
          <input
            type="checkbox"
            checked={draft.freshEachTask}
            onChange={(event) => { change({ freshEachTask: event.target.checked }); }}
          />
          Start fresh after each task
        </label>
        <small>Saves tokens on long jobs, because the next task does not carry this one along.</small>
      </div>
      <ul>
        {problems.map((problem) => (
          <li key={problem} role="alert">
            {problem}
          </li>
        ))}
      </ul>
      <button type="submit" disabled={!canCreate}>
        Create agent
      </button>
    </form>
  );
}
