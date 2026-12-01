import { useState, type SyntheticEvent } from "react";
import type { ChatEntry } from "../domain/chat-entry";

interface ChatPanelProps {
  readonly entries: readonly ChatEntry[];
  readonly canSend: boolean;
  readonly onSend: (text: string) => void;
}

export function ChatPanel({ entries, canSend, onSend }: ChatPanelProps) {
  const [draft, setDraft] = useState("");

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const text = draft.trim();
    if (text === "") return;
    onSend(text);
    setDraft("");
  }

  return (
    <section>
      <ol aria-label="Messages">
        {entries.map((entry, index) => (
          <li key={index}>
            {entry.author === "system" ? (
              <em>{entry.text}</em>
            ) : (
              <>
                <strong>{entry.author === "user" ? `You → ${entry.agentId}:` : `${entry.agentId}:`}</strong>{" "}
                <span>{entry.text}</span>
              </>
            )}
          </li>
        ))}
      </ol>
      <form aria-label="Chat" onSubmit={submit}>
        <label>
          Message
          <input value={draft} onChange={(event) => { setDraft(event.target.value); }} />
        </label>
        <button type="submit" disabled={!canSend}>
          Send
        </button>
      </form>
    </section>
  );
}
