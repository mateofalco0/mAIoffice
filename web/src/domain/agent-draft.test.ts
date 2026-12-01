import { describe, expect, it } from "vitest";
import type { AgentView } from "./agent-view";
import {
  draftFromAgent,
  toCreateRequest,
  toUpdateRequest,
  validateAgentDraft,
  type AgentDraft,
} from "./agent-draft";

function draft(changes: Partial<AgentDraft> = {}): AgentDraft {
  return {
    name: "code-reviewer",
    description: "Reviews pull requests",
    model: "haiku",
    toolPreset: "read-only",
    currentTools: [],
    maxTurns: "",
    instructions: "Review the diff and list problems.",
    sector: 0,
    connectors: [],
    ...changes,
  };
}

describe("validateAgentDraft", () => {
  it("accepts a complete draft", () => {
    expect(validateAgentDraft(draft())).toEqual([]);
  });

  it.each(["Code-Reviewer", "code reviewer", "-reviewer", "reviewer-", "code--reviewer", ""])(
    "rejects the name %j",
    (name) => {
      expect(validateAgentDraft(draft({ name }))).toEqual([
        "Name must be lowercase words joined by hyphens, like code-reviewer.",
      ]);
    },
  );

  it("keeps chelo for the orchestrator", () => {
    expect(validateAgentDraft(draft({ name: "chelo" }))).toEqual([
      "chelo is reserved for the orchestrator.",
    ]);
  });

  it("asks for a description and for instructions", () => {
    expect(validateAgentDraft(draft({ description: "  ", instructions: "" }))).toEqual([
      "Describe what the agent is for.",
      "Write the instructions the agent follows.",
    ]);
  });

  it.each(["0", "-2", "1.5", "many"])("rejects %j as a turn limit", (maxTurns) => {
    expect(validateAgentDraft(draft({ maxTurns }))).toEqual([
      "Max turns must be a whole number of 1 or more.",
    ]);
  });

  it("accepts a turn limit", () => {
    expect(validateAgentDraft(draft({ maxTurns: "5" }))).toEqual([]);
  });
});

describe("the sector and the connected apps", () => {
  it.each([-1, 4, 1.5])("rejects the sector %j", (sector) => {
    expect(validateAgentDraft(draft({ sector }))).toEqual(["Pick one of the four sectors."]);
  });

  it.each([0, 3])("accepts the sector %j", (sector) => {
    expect(validateAgentDraft(draft({ sector }))).toEqual([]);
  });

  it("asks for the sector and the connected apps in the request", () => {
    const request = toCreateRequest(draft({ sector: 2, connectors: ["gmail", "google-sheets"] }));

    expect(request).toMatchObject({ sector: 2, connectors: ["gmail", "google-sheets"] });
  });

  it("takes no connected apps unless asked", () => {
    expect(toCreateRequest(draft())).toMatchObject({ sector: 0, connectors: [] });
  });
});

describe("toCreateRequest", () => {
  it("builds the message the connector expects", () => {
    expect(toCreateRequest(draft({ maxTurns: "5" }))).toEqual({
      type: "agent_create_requested",
      name: "code-reviewer",
      description: "Reviews pull requests",
      tools: ["Read", "Grep", "Glob"],
      model: "haiku",
      instructions: "Review the diff and list problems.",
      max_turns: 5,
      sector: 0,
      connectors: [],
    });
  });

  it("trims what the user typed and leaves the limit empty when there is none", () => {
    const request = toCreateRequest(draft({ name: " mailer ", description: " Mails ", instructions: " Mail. " }));

    expect(request).toMatchObject({ name: "mailer", description: "Mails", instructions: "Mail.", max_turns: null });
  });

  it("lets an agent inherit every tool when the preset is all", () => {
    expect(toCreateRequest(draft({ toolPreset: "all" })).tools).toEqual([]);
  });

  it("lets an agent edit files when the preset says so", () => {
    expect(toCreateRequest(draft({ toolPreset: "edit" })).tools).toEqual([
      "Read",
      "Grep",
      "Glob",
      "Edit",
      "Write",
    ]);
  });
});


describe("draftFromAgent", () => {
  const mailer: AgentView = {
    id: "mailer",
    status: "idle",
    description: "Writes email",
    sector: 2,
    model: "haiku",
    tools: ["Grep", "Read", "Glob"],
    instructions: "Draft emails.",
    maxTurns: 5,
    connectors: ["gmail"],
  };

  it("fills the form with what the agent was made from", () => {
    expect(draftFromAgent(mailer)).toEqual({
      name: "mailer",
      description: "Writes email",
      model: "haiku",
      toolPreset: "read-only",
      currentTools: ["Grep", "Read", "Glob"],
      maxTurns: "5",
      instructions: "Draft emails.",
      sector: 2,
      connectors: ["gmail"],
    });
  });

  it("recognises the tools of a preset whatever order they are in", () => {
    expect(draftFromAgent({ ...mailer, tools: ["Edit", "Write", "Read", "Grep", "Glob"] }).toolPreset).toBe("edit");
  });

  it("says every tool for an agent with no tools listed", () => {
    expect(draftFromAgent({ ...mailer, tools: [] }).toolPreset).toBe("all");
  });

  it("keeps the tools of an agent whose list matches no preset", () => {
    const draft = draftFromAgent({ ...mailer, tools: ["Read", "Bash"] });

    expect(draft.toolPreset).toBe("current");
    expect(draft.currentTools).toEqual(["Read", "Bash"]);
  });

  it("starts from sensible values for an agent written by hand that says little", () => {
    const draft = draftFromAgent({ id: "hand", status: "idle" });

    expect(draft).toMatchObject({
      name: "hand",
      description: "",
      model: "sonnet",
      toolPreset: "all",
      maxTurns: "",
      instructions: "",
      sector: 0,
      connectors: [],
    });
  });
});

describe("toUpdateRequest", () => {
  it("asks to rewrite the agent with everything in the form", () => {
    const request = toUpdateRequest(draft({ sector: 3, connectors: ["gmail"], maxTurns: "4" }));

    expect(request).toEqual({
      type: "agent_update_requested",
      name: "code-reviewer",
      description: "Reviews pull requests",
      tools: ["Read", "Grep", "Glob"],
      model: "haiku",
      instructions: "Review the diff and list problems.",
      max_turns: 4,
      sector: 3,
      connectors: ["gmail"],
    });
  });

  it("keeps the tools of an agent whose list matched no preset", () => {
    const request = toUpdateRequest(draft({ toolPreset: "current", currentTools: ["Read", "Bash"] }));

    expect(request.tools).toEqual(["Read", "Bash"]);
  });

  it("keeps them when creating from such a draft too", () => {
    expect(toCreateRequest(draft({ toolPreset: "current", currentTools: ["Bash"] })).tools).toEqual(["Bash"]);
  });
});
