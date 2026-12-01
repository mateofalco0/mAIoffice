import { describe, expect, it } from "vitest";
import { parseServerMessage } from "./parse-server-message";

const parse = (value: unknown): ReturnType<typeof parseServerMessage> =>
  parseServerMessage(JSON.stringify(value));

describe("parseServerMessage", () => {
  it("reads a status change", () => {
    expect(parse({ type: "agent_status_changed", agent_id: "chelo", status: "working" })).toEqual({
      type: "agent_status_changed",
      agent_id: "chelo",
      status: "working",
    });
  });

  it("reads an agent reply", () => {
    expect(parse({ type: "agent_replied", agent_id: "chelo", text: "Done" })).toEqual({
      type: "agent_replied",
      agent_id: "chelo",
      text: "Done",
    });
  });

  it("reads the list of agents with the sector each one works in", () => {
    const agents = [{ name: "mailer", description: "Writes email", sector: 2, model: "", tools: [], instructions: "", max_turns: null, connectors: [] }];

    expect(parse({ type: "agents_listed", agents })).toEqual({ type: "agents_listed", agents });
  });

  it("puts an agent with no sector in the first one", () => {
    const agents = [{ name: "mailer", description: "Writes email" }];

    expect(parse({ type: "agents_listed", agents })).toEqual({
      type: "agents_listed",
      agents: [
        {
          name: "mailer",
          description: "Writes email",
          sector: 0,
          model: "",
          tools: [],
          instructions: "",
          max_turns: null,
          connectors: [],
        },
      ],
    });
  });

  it("reads the whole definition of a listed agent", () => {
    const agent = {
      name: "mailer",
      description: "Writes email",
      sector: 1,
      model: "haiku",
      tools: ["Read", "Grep"],
      instructions: "Be brief.",
      max_turns: 4,
      connectors: ["gmail", "google-sheets"],
    };

    expect(parse({ type: "agents_listed", agents: [agent] })).toEqual({ type: "agents_listed", agents: [agent] });
  });

  it("fills in what a listed agent leaves out", () => {
    expect(parse({ type: "agent_created", agent: { name: "a", description: "d" } })).toEqual({
      type: "agent_created",
      agent: {
        name: "a",
        description: "d",
        sector: 0,
        model: "",
        tools: [],
        instructions: "",
        max_turns: null,
        connectors: [],
      },
    });
  });

  it("reads an updated agent", () => {
    const agent = { name: "a", description: "d", sector: 2, model: "haiku", tools: [], instructions: "x", max_turns: null, connectors: [] };

    expect(parse({ type: "agent_updated", agent })).toEqual({ type: "agent_updated", agent });
  });

  it("reads a failed update", () => {
    const message = { type: "agent_update_failed", name: "mailer", reason: "No such agent." };

    expect(parse(message)).toEqual(message);
  });

  it("reads the names of the four sectors", () => {
    const message = { type: "sectors_listed", names: ["Dev", "Mail", "Docs", "General"] };

    expect(parse(message)).toEqual(message);
  });

  it("reads how full an agent's context is", () => {
    const message = {
      type: "agent_usage_reported",
      agent_id: "chelo",
      total_cost_usd: 0.1,
      turns: 1,
      context_tokens: 32000,
      context_window: 1000000,
    };

    expect(parse(message)).toEqual(message);
  });

  it("treats a usage report without a context as an unknown one", () => {
    expect(parse({ type: "agent_usage_reported", agent_id: "chelo", total_cost_usd: 0.1, turns: 1 })).toEqual({
      type: "agent_usage_reported",
      agent_id: "chelo",
      total_cost_usd: 0.1,
      turns: 1,
      context_tokens: 0,
      context_window: 0,
    });
  });

  it("reads a created agent", () => {
    const agent = {
      name: "mailer",
      description: "Writes email",
      sector: 1,
      model: "",
      tools: [],
      instructions: "",
      max_turns: null,
      connectors: [],
    };

    expect(parse({ type: "agent_created", agent })).toEqual({ type: "agent_created", agent });
  });

  it("reads a dismissed agent", () => {
    const message = { type: "agent_dismissed", name: "mailer" };

    expect(parse(message)).toEqual(message);
  });

  it("reads a failed dismissal", () => {
    const message = { type: "agent_dismissal_failed", name: "mailer", reason: "No such agent." };

    expect(parse(message)).toEqual(message);
  });

  it("reads a conversation that was started afresh", () => {
    const message = { type: "conversation_reset", agent_id: "mailer" };

    expect(parse(message)).toEqual(message);
  });

  it("reads a failed creation", () => {
    const message = { type: "agent_creation_failed", name: "mailer", reason: "It exists" };

    expect(parse(message)).toEqual(message);
  });

  it("reads a usage report", () => {
    const message = {
      type: "agent_usage_reported",
      agent_id: "chelo",
      total_cost_usd: 0.1,
      turns: 2,
      context_tokens: 0,
      context_window: 0,
    };

    expect(parse(message)).toEqual(message);
  });

  it("reads a permission request", () => {
    const message = {
      type: "permission_requested",
      request_id: "r-1",
      agent_id: "mailer",
      tool_name: "Bash",
      summary: "ls",
    };

    expect(parse(message)).toEqual(message);
  });

  it("reads how a permission request ended", () => {
    const message = { type: "permission_resolved", request_id: "r-1", outcome: "timed_out" };

    expect(parse(message)).toEqual(message);
  });

  it.each([true, false])("reads a connector that is online=%s", (online) => {
    const message = { type: "connector_status_changed", online };

    expect(parse(message)).toEqual(message);
  });

  it.each([
    ["text that is not JSON", "not json"],
    ["JSON that is not an object", "42"],
    ["JSON null", "null"],
    ["an unknown message type", JSON.stringify({ type: "agent_exploded" })],
    [
      "a status the web does not know",
      JSON.stringify({ type: "agent_status_changed", agent_id: "chelo", status: "sleeping" }),
    ],
    [
      "a status change without an agent",
      JSON.stringify({ type: "agent_status_changed", status: "idle" }),
    ],
    [
      "a status change with an empty agent",
      JSON.stringify({ type: "agent_status_changed", agent_id: "", status: "idle" }),
    ],
    ["a list whose agents are not a list", JSON.stringify({ type: "agents_listed", agents: "all" })],
    [
      "a list with an agent that has no description",
      JSON.stringify({ type: "agents_listed", agents: [{ name: "mailer" }] }),
    ],
    [
      "a list with a blank agent name",
      JSON.stringify({ type: "agents_listed", agents: [{ name: " ", description: "x" }] }),
    ],
    ["a created agent that is not an object", JSON.stringify({ type: "agent_created", agent: "mailer" })],
    ["a failed creation without a reason", JSON.stringify({ type: "agent_creation_failed", name: "mailer" })],
    ["a fresh conversation without an agent", JSON.stringify({ type: "conversation_reset" })],
    ["a list with an agent in a sector that does not exist", JSON.stringify({ type: "agents_listed", agents: [{ name: "a", description: "x", sector: 4 }] })],
    ["a list with a sector that is not a number", JSON.stringify({ type: "agents_listed", agents: [{ name: "a", description: "x", sector: "one" }] })],
    ["sector names that are not four", JSON.stringify({ type: "sectors_listed", names: ["a", "b", "c"] })],
    ["sector names that are not a list", JSON.stringify({ type: "sectors_listed", names: "abcd" })],
    ["a blank sector name", JSON.stringify({ type: "sectors_listed", names: ["a", " ", "c", "d"] })],
    ["a usage report with a negative context", JSON.stringify({ type: "agent_usage_reported", agent_id: "chelo", total_cost_usd: 0, turns: 0, context_tokens: -1, context_window: 0 })],
    ["an agent whose tools are not a list", JSON.stringify({ type: "agent_created", agent: { name: "a", description: "d", tools: "Read" } })],
    ["an agent whose tools are not text", JSON.stringify({ type: "agent_created", agent: { name: "a", description: "d", tools: [1] } })],
    ["an agent whose model is not text", JSON.stringify({ type: "agent_created", agent: { name: "a", description: "d", model: 3 } })],
    ["an agent whose instructions are not text", JSON.stringify({ type: "agent_created", agent: { name: "a", description: "d", instructions: 3 } })],
    ["an agent with a turn limit of zero", JSON.stringify({ type: "agent_created", agent: { name: "a", description: "d", max_turns: 0 } })],
    ["an agent with an app that is not offered", JSON.stringify({ type: "agent_created", agent: { name: "a", description: "d", connectors: ["slack"] } })],
    ["an agent with apps that are not a list", JSON.stringify({ type: "agent_created", agent: { name: "a", description: "d", connectors: "gmail" } })],
    ["an update that is not an object", JSON.stringify({ type: "agent_updated", agent: 3 })],
    ["a failed update without a reason", JSON.stringify({ type: "agent_update_failed", name: "mailer" })],
    ["a dismissal without a name", JSON.stringify({ type: "agent_dismissed" })],
    ["a failed dismissal without a reason", JSON.stringify({ type: "agent_dismissal_failed", name: "mailer" })],
    [
      "a usage report with a negative cost",
      JSON.stringify({ type: "agent_usage_reported", agent_id: "chelo", total_cost_usd: -1, turns: 1 }),
    ],
    [
      "a usage report whose cost is text",
      JSON.stringify({ type: "agent_usage_reported", agent_id: "chelo", total_cost_usd: "free", turns: 1 }),
    ],
    [
      "a usage report with half a turn",
      JSON.stringify({ type: "agent_usage_reported", agent_id: "chelo", total_cost_usd: 0.1, turns: 1.5 }),
    ],
    [
      "a permission request without a summary",
      JSON.stringify({ type: "permission_requested", request_id: "r", agent_id: "a", tool_name: "Bash" }),
    ],
    [
      "a permission request with a blank tool",
      JSON.stringify({
        type: "permission_requested",
        request_id: "r",
        agent_id: "a",
        tool_name: " ",
        summary: "ls",
      }),
    ],
    [
      "a resolution with an outcome it does not know",
      JSON.stringify({ type: "permission_resolved", request_id: "r-1", outcome: "maybe" }),
    ],
    [
      "a resolution without a request",
      JSON.stringify({ type: "permission_resolved", outcome: "allowed" }),
    ],
    [
      "a connector status that is not a boolean",
      JSON.stringify({ type: "connector_status_changed", online: "yes" }),
    ],
    ["a reply without text", JSON.stringify({ type: "agent_replied", agent_id: "chelo" })],
    [
      "a reply with blank text",
      JSON.stringify({ type: "agent_replied", agent_id: "chelo", text: " " }),
    ],
  ])("ignores %s", (_description, raw) => {
    expect(parseServerMessage(raw)).toBeNull();
  });
});
