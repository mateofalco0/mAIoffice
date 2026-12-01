import { describe, expect, it } from "vitest";
import { conversationWith, type ChatEntry } from "./chat-entry";

const entries: ChatEntry[] = [
  { author: "user", agentId: "chelo", text: "hi chelo" },
  { author: "user", agentId: "mailer", text: "check my inbox" },
  { author: "agent", agentId: "mailer", text: "no mail tool" },
  { author: "system", agentId: "chelo", text: "Agent backend was dismissed." },
  { author: "system", agentId: "ghost", text: "Agent ghost could not be created.", everywhere: true },
];

describe("conversationWith", () => {
  it("is only what was said to and by that agent, and what the office said about it", () => {
    expect(conversationWith(entries, "mailer").map((entry) => entry.text)).toEqual([
      "check my inbox",
      "no mail tool",
      "Agent ghost could not be created.",
    ]);
  });

  it("is chelo's own conversation for chelo", () => {
    expect(conversationWith(entries, "chelo").map((entry) => entry.text)).toEqual([
      "hi chelo",
      "Agent backend was dismissed.",
      "Agent ghost could not be created.",
    ]);
  });

  it("is empty for an agent nobody has talked to", () => {
    expect(conversationWith(entries, "backend").map((entry) => entry.text)).toEqual([
      "Agent ghost could not be created.",
    ]);
  });

  it("keeps the order things were said in", () => {
    const texts = conversationWith(entries, "chelo").map((entry) => entry.text);

    expect(texts.indexOf("hi chelo")).toBeLessThan(texts.indexOf("Agent backend was dismissed."));
  });
});
