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
      permissions: [],
      connectorOnline: null,
      sectors: ["Development", "Inbox", "Documents", "General"],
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

  describe("agents the connector reports", () => {
    const mailer = { name: "mailer", description: "Writes email", sector: 0 };

    it("adds the listed agents as idle, with their description", () => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "agents_listed",
        agents: [mailer],
      });

      expect(state.agents).toEqual([
        { id: "chelo", status: "idle" },
        { id: "mailer", status: "idle", description: "Writes email", sector: 0 },
      ]);
    });

    it("keeps what it already knew about a listed agent", () => {
      const working = applyServerMessage(initialOfficeState(), {
        type: "agent_status_changed",
        agent_id: "mailer",
        status: "working",
      });

      const state = applyServerMessage(working, { type: "agents_listed", agents: [mailer] });

      expect(state.agents[1]).toEqual({ id: "mailer", status: "working", description: "Writes email", sector: 0 });
    });

    it("adds a created agent and says so in the chat", () => {
      const state = applyServerMessage(initialOfficeState(), { type: "agent_created", agent: mailer });

      expect(state.agents.map((agent) => agent.id)).toEqual(["chelo", "mailer"]);
      expect(state.chat).toEqual([{ author: "system", agentId: "mailer", text: "Agent mailer was created." }]);
    });

    it("takes a dismissed agent out of the office, with what it was waiting for, and says so", () => {
      const withMailer = applyServerMessage(initialOfficeState(), { type: "agent_created", agent: mailer });
      const asking = applyServerMessage(withMailer, {
        type: "permission_requested",
        request_id: "r-1",
        agent_id: "mailer",
        tool_name: "Bash",
        summary: "ls",
      });

      const state = applyServerMessage(asking, { type: "agent_dismissed", name: "mailer" });

      expect(state.agents.map((agent) => agent.id)).toEqual(["chelo"]);
      expect(state.permissions).toEqual([]);
      expect(state.chat.at(-1)).toEqual({ author: "system", agentId: "chelo", text: "Agent mailer was dismissed." });
    });

    it("keeps what other agents are waiting for when one is dismissed", () => {
      const asking = applyServerMessage(initialOfficeState(), {
        type: "permission_requested",
        request_id: "r-1",
        agent_id: "chelo",
        tool_name: "Bash",
        summary: "ls",
      });

      const state = applyServerMessage(asking, { type: "agent_dismissed", name: "mailer" });

      expect(state.permissions).toHaveLength(1);
    });

    it("remembers the names of the four sectors", () => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "sectors_listed",
        names: ["Dev", "Mail", "Docs", "General"],
      });

      expect(state.sectors).toEqual(["Dev", "Mail", "Docs", "General"]);
    });

    it("places a listed agent in its sector", () => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "agents_listed",
        agents: [{ name: "mailer", description: "Writes email", sector: 3 }],
      });

      expect(state.agents[1]).toMatchObject({ id: "mailer", sector: 3 });
    });

    it("places a created agent in the sector it was made for", () => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "agent_created",
        agent: { name: "mailer", description: "Writes email", sector: 2 },
      });

      expect(state.agents[1]).toMatchObject({ id: "mailer", sector: 2 });
    });

    it("keeps how full an agent's context is, and how big its window is", () => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "agent_usage_reported",
        agent_id: "chelo",
        total_cost_usd: 0.1,
        turns: 1,
        context_tokens: 32000,
        context_window: 1000000,
      });

      expect(state.agents[0]).toMatchObject({ contextTokens: 32000, contextWindow: 1000000 });
    });

    it("empties the context gauge when a fresh conversation starts", () => {
      const full = applyServerMessage(initialOfficeState(), {
        type: "agent_usage_reported",
        agent_id: "chelo",
        total_cost_usd: 0.1,
        turns: 1,
        context_tokens: 32000,
        context_window: 1000000,
      });

      const state = applyServerMessage(full, { type: "conversation_reset", agent_id: "chelo" });

      expect(state.agents[0]).toEqual({ id: "chelo", status: "idle" });
    });

    it("starts a fresh conversation: idle, no spend yet, nothing pending, and says so", () => {
      const working = applyServerMessage(
        applyServerMessage(
          applyServerMessage(initialOfficeState(), { type: "agent_created", agent: mailer }),
          { type: "agent_usage_reported", agent_id: "mailer", total_cost_usd: 0.4, turns: 3, context_tokens: 0, context_window: 0 },
        ),
        { type: "permission_requested", request_id: "r-1", agent_id: "mailer", tool_name: "Bash", summary: "ls" },
      );

      const state = applyServerMessage(working, { type: "conversation_reset", agent_id: "mailer" });

      expect(state.agents[1]).toEqual({ id: "mailer", status: "idle", description: "Writes email", sector: 0 });
      expect(state.permissions).toEqual([]);
      expect(state.chat.at(-1)).toEqual({
        author: "system",
        agentId: "mailer",
        text: "Started a fresh conversation with mailer.",
      });
    });

    it("keeps the spend of the other agents when one starts a fresh conversation", () => {
      const spent = applyServerMessage(initialOfficeState(), {
        type: "agent_usage_reported",
        agent_id: "chelo",
        total_cost_usd: 0.2,
        turns: 2,
        context_tokens: 100,
        context_window: 1000,
      });

      const state = applyServerMessage(spent, { type: "conversation_reset", agent_id: "mailer" });

      expect(state.agents[0]).toEqual({
        id: "chelo",
        status: "idle",
        totalCostUsd: 0.2,
        turns: 2,
        contextTokens: 100,
        contextWindow: 1000,
      });
    });

    it("explains in the chat why an agent could not be dismissed and keeps it", () => {
      const withMailer = applyServerMessage(initialOfficeState(), { type: "agent_created", agent: mailer });

      const state = applyServerMessage(withMailer, {
        type: "agent_dismissal_failed",
        name: "mailer",
        reason: "The agent file could not be deleted: Permission denied.",
      });

      expect(state.agents.map((agent) => agent.id)).toEqual(["chelo", "mailer"]);
      expect(state.chat.at(-1)).toEqual({
        author: "system",
        agentId: "mailer",
        text: "Agent mailer could not be dismissed: The agent file could not be deleted: Permission denied.",
      });
    });

    it("explains in the chat why an agent could not be created", () => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "agent_creation_failed",
        name: "mailer",
        reason: "An agent with that name already exists.",
      });

      expect(state.chat).toEqual([
        {
          author: "system",
          agentId: "mailer",
          text: "Agent mailer could not be created: An agent with that name already exists.",
        },
      ]);
      expect(state.agents).toHaveLength(1);
    });

    it("records what an agent has spent", () => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "agent_usage_reported",
        agent_id: "chelo",
        total_cost_usd: 0.114,
        turns: 2,
        context_tokens: 0,
        context_window: 0,
      });

      expect(state.agents[0]).toEqual({
        id: "chelo",
        status: "idle",
        totalCostUsd: 0.114,
        turns: 2,
        contextTokens: 0,
        contextWindow: 0,
      });
    });

    it("records the spend of an agent it had not seen", () => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "agent_usage_reported",
        agent_id: "builder",
        total_cost_usd: 0.5,
        turns: 1,
        context_tokens: 0,
        context_window: 0,
      });

      expect(state.agents[1]).toMatchObject({ id: "builder", status: "idle", totalCostUsd: 0.5, turns: 1 });
    });
  });

  describe("permission requests", () => {
    const asked = {
      type: "permission_requested",
      request_id: "r-1",
      agent_id: "mailer",
      tool_name: "Write",
      summary: "/work/note.txt",
    } as const;

    it("keeps a request until it is resolved", () => {
      const state = applyServerMessage(initialOfficeState(), asked);

      expect(state.permissions).toEqual([
        { requestId: "r-1", agentId: "mailer", toolName: "Write", summary: "/work/note.txt" },
      ]);
    });

    it("does not list the same request twice", () => {
      const once = applyServerMessage(initialOfficeState(), asked);

      expect(applyServerMessage(once, asked).permissions).toHaveLength(1);
    });

    it.each([
      ["allowed", "Permission for Write by mailer was allowed."],
      ["denied", "Permission for Write by mailer was denied."],
      ["timed_out", "Permission for Write by mailer ran out of time and was denied."],
    ] as const)("removes a request that was %s and says so in the chat", (outcome, text) => {
      const pending = applyServerMessage(initialOfficeState(), asked);

      const state = applyServerMessage(pending, {
        type: "permission_resolved",
        request_id: "r-1",
        outcome,
      });

      expect(state.permissions).toEqual([]);
      expect(state.chat).toEqual([{ author: "system", agentId: "mailer", text }]);
    });

    it("ignores the resolution of a request it never saw", () => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "permission_resolved",
        request_id: "unknown",
        outcome: "allowed",
      });

      expect(state).toEqual(initialOfficeState());
    });
  });

  describe("the connector", () => {
    it("is not known to be there or away until the server says so", () => {
      expect(initialOfficeState().connectorOnline).toBeNull();
    });

    it.each([true, false])("is remembered as online=%s", (online) => {
      const state = applyServerMessage(initialOfficeState(), {
        type: "connector_status_changed",
        online,
      });

      expect(state.connectorOnline).toBe(online);
    });
  });
});
