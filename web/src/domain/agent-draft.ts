import type { AgentCreateRequested, AgentUpdateRequested } from "../protocol/messages";
import type { AgentView } from "./agent-view";
import type { ConnectorApp } from "./connector-apps";
import { DEFAULT_MODEL } from "./model-choices";
import { ORCHESTRATOR_ID } from "./orchestrator";
import { DEFAULT_TOOL_PRESET, TOOL_PRESETS, type ToolPresetKey } from "./tool-presets";

// The same rule as the protocol: the name becomes the agent's file name.
export const AGENT_NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SECTOR_COUNT = 4;
const WHOLE_NUMBER = /^[0-9]+$/;

// "current" keeps a list of tools that none of the presets matches, as an agent written by hand
// may have.
export type ToolChoice = ToolPresetKey | "current";

export interface AgentDraft {
  readonly name: string;
  readonly description: string;
  readonly model: string;
  readonly toolPreset: ToolChoice;
  // The tools the agent has now, which "current" keeps as they are.
  readonly currentTools: readonly string[];
  // Kept as typed, so the form can show exactly what the user wrote while it is wrong.
  readonly maxTurns: string;
  readonly instructions: string;
  // The room the agent works in, from 0 to 3.
  readonly sector: number;
  // Connected apps cost context in every session, so an agent only gets the ones asked for.
  readonly connectors: readonly ConnectorApp[];
}

export function emptyDraft(): AgentDraft {
  return {
    name: "",
    description: "",
    model: DEFAULT_MODEL,
    toolPreset: DEFAULT_TOOL_PRESET,
    currentTools: [],
    maxTurns: "",
    instructions: "",
    sector: 0,
    connectors: [],
  };
}

function sameTools(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((tool) => right.includes(tool));
}

function choiceFor(tools: readonly string[]): ToolChoice {
  const keys = Object.keys(TOOL_PRESETS) as ToolPresetKey[];
  return keys.find((key) => sameTools(TOOL_PRESETS[key].tools, tools)) ?? "current";
}

// The form for teaching an agent starts from what it was made from.
export function draftFromAgent(agent: AgentView): AgentDraft {
  const tools = agent.tools ?? [];
  return {
    name: agent.id,
    description: agent.description ?? "",
    // An agent written by hand may not name a model, and then the usual one is offered.
    model: agent.model === undefined || agent.model === "" ? DEFAULT_MODEL : agent.model,
    toolPreset: choiceFor(tools),
    currentTools: tools,
    maxTurns: agent.maxTurns === undefined ? "" : String(agent.maxTurns),
    instructions: agent.instructions ?? "",
    sector: agent.sector ?? 0,
    connectors: agent.connectors ?? [],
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

function toolsOf(draft: AgentDraft): string[] {
  return draft.toolPreset === "current" ? [...draft.currentTools] : [...TOOL_PRESETS[draft.toolPreset].tools];
}

function definitionOf(draft: AgentDraft): Omit<AgentCreateRequested, "type"> {
  const maxTurns = draft.maxTurns.trim();
  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    tools: toolsOf(draft),
    model: draft.model,
    instructions: draft.instructions.trim(),
    max_turns: maxTurns === "" ? null : Number(maxTurns),
    sector: draft.sector,
    connectors: [...draft.connectors],
  };
}

export function toCreateRequest(draft: AgentDraft): AgentCreateRequested {
  return { type: "agent_create_requested", ...definitionOf(draft) };
}

export function toUpdateRequest(draft: AgentDraft): AgentUpdateRequested {
  return { type: "agent_update_requested", ...definitionOf(draft) };
}
