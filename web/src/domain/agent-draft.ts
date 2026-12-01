import type { AgentCreateRequested } from "../protocol/messages";
import { DEFAULT_MODEL } from "./model-choices";
import { ORCHESTRATOR_ID } from "./orchestrator";
import { DEFAULT_TOOL_PRESET, TOOL_PRESETS, type ToolPresetKey } from "./tool-presets";

// The same rule as the protocol: the name becomes the agent's file name.
export const AGENT_NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const WHOLE_NUMBER = /^[0-9]+$/;

export interface AgentDraft {
  readonly name: string;
  readonly description: string;
  readonly model: string;
  readonly toolPreset: ToolPresetKey;
  // Kept as typed, so the form can show exactly what the user wrote while it is wrong.
  readonly maxTurns: string;
  readonly instructions: string;
}

export function emptyDraft(): AgentDraft {
  return {
    name: "",
    description: "",
    model: DEFAULT_MODEL,
    toolPreset: DEFAULT_TOOL_PRESET,
    maxTurns: "",
    instructions: "",
  };
}

export function validateAgentDraft(draft: AgentDraft): string[] {
  const problems: string[] = [];
  const name = draft.name.trim();
  if (name === ORCHESTRATOR_ID) {
    problems.push(`${ORCHESTRATOR_ID} is reserved for the orchestrator.`);
  } else if (!AGENT_NAME_PATTERN.test(name)) {
    problems.push("Name must be lowercase words joined by hyphens, like code-reviewer.");
  }
  if (draft.description.trim() === "") problems.push("Describe what the agent is for.");
  if (draft.instructions.trim() === "") problems.push("Write the instructions the agent follows.");
  const maxTurns = draft.maxTurns.trim();
  if (maxTurns !== "" && !(WHOLE_NUMBER.test(maxTurns) && Number(maxTurns) >= 1)) {
    problems.push("Max turns must be a whole number of 1 or more.");
  }
  return problems;
}

export function toCreateRequest(draft: AgentDraft): AgentCreateRequested {
  const maxTurns = draft.maxTurns.trim();
  return {
    type: "agent_create_requested",
    name: draft.name.trim(),
    description: draft.description.trim(),
    tools: [...TOOL_PRESETS[draft.toolPreset].tools],
    model: draft.model,
    instructions: draft.instructions.trim(),
    max_turns: maxTurns === "" ? null : Number(maxTurns),
  };
}
