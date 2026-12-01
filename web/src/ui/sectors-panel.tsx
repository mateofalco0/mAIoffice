import { useEffect, useState, type SyntheticEvent } from "react";

// The same limit as the connector, because the name is written on the room's sign.
const MAX_SECTOR_NAME_LENGTH = 24;

interface SectorsPanelProps {
  readonly names: readonly string[];
  readonly canRename: boolean;
  readonly onRename: (slot: number, name: string) => void;
}

export function SectorsPanel({ names, canRename, onRename }: SectorsPanelProps) {
  const [drafts, setDrafts] = useState<readonly string[]>(names);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    setDrafts(names);
  }, [names]);

  function change(slot: number, value: string): void {
    setDrafts((current) => current.map((draft, index) => (index === slot ? value : draft)));
  }

  function save(event: SyntheticEvent, slot: number, draft: string): void {
    event.preventDefault();
    const name = draft.trim();
    if (name === "") {
      setProblem("Give the sector a name.");
    } else if (name.length > MAX_SECTOR_NAME_LENGTH) {
      setProblem(`A sector name can have at most ${String(MAX_SECTOR_NAME_LENGTH)} characters.`);
    } else {
      setProblem(null);
      onRename(slot, name);
    }
  }

  return (
    <div className="sectors-panel">
      <p>The four rooms come built. Give each one the name of the work done in it.</p>
      {drafts.map((draft, slot) => (
        <form
          key={slot}
          className="sector-row"
          onSubmit={(event) => {
            save(event, slot, draft);
          }}
        >
          <label>
            {`Name of sector ${String(slot + 1)}`}
            <input
              value={draft}
              onChange={(event) => {
                change(slot, event.target.value);
              }}
            />
          </label>
          <button
            type="submit"
            aria-label={`Save name of sector ${String(slot + 1)}`}
            disabled={!canRename || draft.trim() === names[slot]}
          >
            Save
          </button>
        </form>
      ))}
      {problem !== null && <p role="alert">{problem}</p>}
    </div>
  );
}
