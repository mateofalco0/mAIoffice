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
    ["a reply without text", JSON.stringify({ type: "agent_replied", agent_id: "chelo" })],
    [
      "a reply with blank text",
      JSON.stringify({ type: "agent_replied", agent_id: "chelo", text: " " }),
    ],
  ])("ignores %s", (_description, raw) => {
    expect(parseServerMessage(raw)).toBeNull();
  });
});
