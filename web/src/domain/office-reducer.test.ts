import { describe, expect, it } from "vitest";
import { ORCHESTRATOR_ID } from "./orchestrator";
import { applyServerMessage, recordUserMessage } from "./office-reducer";
import { initialOfficeState } from "./office-state";

describe("the office", () => {
  it("always starts with chelo, the orchestrator, idle", () => {
    expect(ORCHESTRATOR_ID).toBe("chelo");
    expect(initialOfficeState()).toEqual({
      agents: [{ id: "chelo", status: "idle" }],
      chat: [],
    });
  });

  it("updates the status of a known agent", () => {
    const state = applyServerMessage(initialOfficeState(), {
      type: "agent_status_changed",
      agent_id: "chelo",
      status: "working",
    });

    expect(state.agents).toEqual([{ id: "chelo", status: "working" }]);
  });

  it("adds an agent the first time its status is reported", () => {
    const state = applyServerMessage(initialOfficeState(), {
      type: "agent_status_changed",
      agent_id: "builder",
      status: "waiting_for_input",
    });

    expect(state.agents).toEqual([
      { id: "chelo", status: "idle" },
      { id: "builder", status: "waiting_for_input" },
    ]);
  });

  it("keeps the other agents untouched when one changes", () => {
    const first = applyServerMessage(initialOfficeState(), {
      type: "agent_status_changed",
      agent_id: "builder",
      status: "working",
    });
    const second = applyServerMessage(first, {
      type: "agent_status_changed",
      agent_id: "chelo",
      status: "working",
    });

    expect(second.agents).toEqual([
      { id: "chelo", status: "working" },
      { id: "builder", status: "working" },
    ]);
  });

  it("shows an agent reply in the chat", () => {
    const state = applyServerMessage(initialOfficeState(), {
      type: "agent_replied",
      agent_id: "chelo",
      text: "Done",
    });

    expect(state.chat).toEqual([{ author: "agent", agentId: "chelo", text: "Done" }]);
  });

  it("adds the agent that replied if it was not known yet", () => {
    const state = applyServerMessage(initialOfficeState(), {
      type: "agent_replied",
      agent_id: "builder",
      text: "Built",
    });

    expect(state.agents.map((agent) => agent.id)).toEqual(["chelo", "builder"]);
  });

  it("records what the user said, addressed to an agent", () => {
    const state = recordUserMessage(initialOfficeState(), "chelo", "build the login");

    expect(state.chat).toEqual([{ author: "user", agentId: "chelo", text: "build the login" }]);
  });

  it("does not change the previous state", () => {
    const before = initialOfficeState();

    recordUserMessage(before, "chelo", "hi");

    expect(before.chat).toEqual([]);
  });
});
