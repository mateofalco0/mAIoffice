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

  it("reads the list of agents", () => {
    const agents = [{ name: "mailer", description: "Writes email" }];

    expect(parse({ type: "agents_listed", agents })).toEqual({ type: "agents_listed", agents });
  });

  it("reads a created agent", () => {
    const agent = { name: "mailer", description: "Writes email" };

    expect(parse({ type: "agent_created", agent })).toEqual({ type: "agent_created", agent });
  });

  it("reads a failed creation", () => {
    const message = { type: "agent_creation_failed", name: "mailer", reason: "It exists" };

    expect(parse(message)).toEqual(message);
  });

  it("reads a usage report", () => {
    const message = { type: "agent_usage_reported", agent_id: "chelo", total_cost_usd: 0.1, turns: 2 };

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
    ["a reply without text", JSON.stringify({ type: "agent_replied", agent_id: "chelo" })],
    [
      "a reply with blank text",
      JSON.stringify({ type: "agent_replied", agent_id: "chelo", text: " " }),
    ],
  ])("ignores %s", (_description, raw) => {
    expect(parseServerMessage(raw)).toBeNull();
  });
});
