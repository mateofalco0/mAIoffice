import { useState, type SyntheticEvent } from "react";
import { emptyDraft, toCreateRequest, validateAgentDraft, type AgentDraft } from "../domain/agent-draft";
import { MODEL_CHOICES } from "../domain/model-choices";
import { parseToolPreset, TOOL_PRESETS, type ToolPresetKey } from "../domain/tool-presets";
import type { AgentCreateRequested } from "../protocol/messages";

interface CreateAgentFormProps {
  readonly canCreate: boolean;
  readonly onCreate: (request: AgentCreateRequested) => void;
}

const TOOL_PRESET_KEYS = Object.keys(TOOL_PRESETS) as ToolPresetKey[];

export function CreateAgentForm({ canCreate, onCreate }: CreateAgentFormProps) {
  const [draft, setDraft] = useState<AgentDraft>(emptyDraft);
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
    setDraft(emptyDraft());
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
