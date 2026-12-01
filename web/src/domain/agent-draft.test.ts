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
