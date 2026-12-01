import { describe, expect, it } from "vitest";
import { toCreateRequest, validateAgentDraft, type AgentDraft } from "./agent-draft";

function draft(changes: Partial<AgentDraft> = {}): AgentDraft {
  return {
    name: "code-reviewer",
    description: "Reviews pull requests",
    model: "haiku",
    toolPreset: "read-only",
    maxTurns: "",
    instructions: "Review the diff and list problems.",
    sector: 0,
    connectors: false,
    freshEachTask: false,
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

describe("the sector, connected apps and fresh starts", () => {
  it.each([-1, 4, 1.5])("rejects the sector %j", (sector) => {
    expect(validateAgentDraft(draft({ sector }))).toEqual(["Pick one of the four sectors."]);
  });

  it.each([0, 3])("accepts the sector %j", (sector) => {
    expect(validateAgentDraft(draft({ sector }))).toEqual([]);
  });

  it("asks for them in the request", () => {
    const request = toCreateRequest(draft({ sector: 2, connectors: true, freshEachTask: true }));

    expect(request).toMatchObject({ sector: 2, connectors: true, fresh_each_task: true });
  });

  it("takes none of them unless asked", () => {
    expect(toCreateRequest(draft())).toMatchObject({ sector: 0, connectors: false, fresh_each_task: false });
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
      connectors: false,
      fresh_each_task: false,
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
