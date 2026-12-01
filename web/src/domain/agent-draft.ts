import type { AgentCreateRequested } from "../protocol/messages";
import { DEFAULT_MODEL } from "./model-choices";
import { ORCHESTRATOR_ID } from "./orchestrator";
import { DEFAULT_TOOL_PRESET, TOOL_PRESETS, type ToolPresetKey } from "./tool-presets";

// The same rule as the protocol: the name becomes the agent's file name.
export const AGENT_NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SECTOR_COUNT = 4;
const WHOLE_NUMBER = /^[0-9]+$/;

export interface AgentDraft {
  readonly name: string;
  readonly description: string;
  readonly model: string;
  readonly toolPreset: ToolPresetKey;
  // Kept as typed, so the form can show exactly what the user wrote while it is wrong.
  readonly maxTurns: string;
  readonly instructions: string;
  // The room the agent works in, from 0 to 3.
  readonly sector: number;
  // Connected apps cost context in every session, so an agent only gets them when asked.
  readonly connectors: boolean;
  // Ends the conversation after each task, so the next one starts with an empty context.
  readonly freshEachTask: boolean;
}

export function emptyDraft(): AgentDraft {
  return {
    name: "",
    description: "",
    model: DEFAULT_MODEL,
    toolPreset: DEFAULT_TOOL_PRESET,
    maxTurns: "",
    instructions: "",
    sector: 0,
    connectors: false,
    freshEachTask: false,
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
  if (!Number.isInteger(draft.sector) || draft.sector < 0 || draft.sector >= SECTOR_COUNT) {
    problems.push("Pick one of the four sectors.");
  }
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
    sector: draft.sector,
    connectors: draft.connectors,
    fresh_each_task: draft.freshEachTask,
  };
}
