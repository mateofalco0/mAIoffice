import { useState, type SyntheticEvent } from "react";
import {
  DEFAULT_SECTOR_TEMPLATE,
  parseSectorTemplate,
  SECTOR_TEMPLATE_KEYS,
  SECTOR_TEMPLATES,
  validateSectorName,
  type SectorTemplateKey,
} from "../domain/sector-templates";
import type { AgentCreateRequested } from "../protocol/messages";

interface SectorFormProps {
  readonly canCreate: boolean;
  readonly onCreate: (requests: AgentCreateRequested[]) => void;
}

export function SectorForm({ canCreate, onCreate }: SectorFormProps) {
  const [name, setName] = useState("");
  const [template, setTemplate] = useState<SectorTemplateKey>(DEFAULT_SECTOR_TEMPLATE);
  const [problems, setProblems] = useState<readonly string[]>([]);
  const chosen = SECTOR_TEMPLATES[template];
  const sector = name.trim();
  // Only a valid name is previewed, because the agent names are built from it.
  const preview = validateSectorName(sector).length === 0 ? chosen.build(sector) : [];

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const found = validateSectorName(name);
    setProblems(found);
    if (found.length > 0) return;
    onCreate(chosen.build(sector));
    setName("");
  }

  return (
    <form aria-label="Create sector" className="agent-form" onSubmit={submit}>
      <label>
        Sector name
        <input value={name} onChange={(event) => { setName(event.target.value); }} />
      </label>
      <label>
        Template
        <select
          value={template}
          onChange={(event) => { setTemplate(parseSectorTemplate(event.target.value)); }}
        >
          {SECTOR_TEMPLATE_KEYS.map((key) => (
            <option key={key} value={key}>
              {SECTOR_TEMPLATES[key].label}
            </option>
          ))}
        </select>
      </label>
      <p>{chosen.summary}</p>
      {preview.length > 0 && <p>Creates: {preview.map((agent) => agent.name).join(", ")}</p>}
      <ul>
        {problems.map((problem) => (
          <li key={problem} role="alert">
            {problem}
          </li>
        ))}
      </ul>
      <button type="submit" disabled={!canCreate}>
        Create sector
      </button>
    </form>
  );
}
