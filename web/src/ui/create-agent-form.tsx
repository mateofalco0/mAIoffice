import { emptyDraft, toCreateRequest, type AgentDraft } from "../domain/agent-draft";
import { firstFreeSector } from "../domain/sectors";
import type { AgentCreateRequested } from "../protocol/messages";
import { AgentForm } from "./agent-form";

interface CreateAgentFormProps {
  readonly canCreate: boolean;
  readonly onCreate: (request: AgentCreateRequested) => void;
  // The name of each of the four rooms, and how many desks of each are taken.
  readonly sectors: readonly string[];
  readonly occupancy: readonly number[];
}

export function CreateAgentForm({ canCreate, onCreate, sectors, occupancy }: CreateAgentFormProps) {
  // A new agent starts in the first room that has a free desk.
  const blank = (): AgentDraft => ({ ...emptyDraft(), sector: firstFreeSector(occupancy) });

  return (
    <AgentForm
      title="Create agent"
      submitLabel="Create agent"
      initial={blank()}
      nameLocked={false}
      canSubmit={canCreate}
      sectors={sectors}
      occupancy={occupancy}
      onSubmit={(draft) => {
        onCreate(toCreateRequest(draft));
      }}
      resetTo={blank}
    />
  );
}
