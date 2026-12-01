import { describe, expect, it } from "vitest";
import { serverAddress } from "./server-address";

describe("serverAddress", () => {
  it("uses the address it was configured with when there is one", () => {
    expect(serverAddress("ws://office.example.com", { protocol: "http:", host: "localhost:5173" })).toBe(
      "ws://office.example.com",
    );
  });

  it.each([
    ["http:", "127.0.0.1:8000", "ws://127.0.0.1:8000"],
    ["https:", "office.example.com", "wss://office.example.com"],
  ])("talks to the address the page came from when served by the server itself (%s)", (protocol, host, expected) => {
    expect(serverAddress(undefined, { protocol, host })).toBe(expected);
  });

  it("treats an empty setting as no setting", () => {
    expect(serverAddress("", { protocol: "http:", host: "127.0.0.1:8000" })).toBe("ws://127.0.0.1:8000");
  });
});
