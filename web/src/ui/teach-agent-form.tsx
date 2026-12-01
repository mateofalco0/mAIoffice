import { draftFromAgent, toUpdateRequest } from "../domain/agent-draft";
import type { AgentView } from "../domain/agent-view";
import type { AgentUpdateRequested } from "../protocol/messages";
import { AgentForm } from "./agent-form";

interface TeachAgentFormProps {
  readonly agent: AgentView;
  readonly canTeach: boolean;
  readonly onTeach: (request: AgentUpdateRequested) => void;
  // The name of each of the four rooms, and how many desks of each are taken.
  readonly sectors: readonly string[];
  readonly occupancy: readonly number[];
}

// Changes what an agent was made from, starting from what it is now.
export function TeachAgentForm({ agent, canTeach, onTeach, sectors, occupancy }: TeachAgentFormProps) {
  return (
    <AgentForm
      title="Teach agent"
      submitLabel="Save changes"
      initial={draftFromAgent(agent)}
      nameLocked
      canSubmit={canTeach}
      sectors={sectors}
      occupancy={occupancy}
      ownSector={agent.sector ?? 0}
      onSubmit={(draft) => {
        onTeach(toUpdateRequest(draft));
      }}
    />
  );
}
