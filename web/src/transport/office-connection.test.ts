import { afterEach, describe, expect, it, vi, type Mock } from "vitest";
import { FakeSocket } from "../test-support/fake-socket";
import { OfficeConnection, type ConnectionHandlers } from "./office-connection";

function connect(): { socket: FakeSocket; connection: OfficeConnection; onMessage: Mock<ConnectionHandlers["onMessage"]>; onStatus: Mock<ConnectionHandlers["onStatus"]> } {
  const onMessage = vi.fn<ConnectionHandlers["onMessage"]>();
  const onStatus = vi.fn<ConnectionHandlers["onStatus"]>();
  let created: FakeSocket | undefined;
  const connection = new OfficeConnection("ws://server/ws/browser/abc", { onMessage, onStatus }, (url) => {
    created = new FakeSocket(url);
    return created;
  });
  if (created === undefined) throw new Error("the socket was not created");
  return { socket: created, connection, onMessage, onStatus };
}

describe("OfficeConnection", () => {
  it("connects to the given address and starts as connecting", () => {
    const { socket, onStatus } = connect();

    expect(socket.url).toBe("ws://server/ws/browser/abc");
    expect(onStatus).toHaveBeenCalledWith("connecting");
  });

  it("reports when the connection opens and closes", () => {
    const { socket, onStatus } = connect();

    socket.open();
    socket.close();

    expect(onStatus.mock.calls.map((call) => call[0])).toEqual(["connecting", "open", "closed"]);
  });

  it("passes on the messages it understands", () => {
    const { socket, onMessage } = connect();

    socket.receive(JSON.stringify({ type: "agent_replied", agent_id: "chelo", text: "Done" }));

    expect(onMessage).toHaveBeenCalledWith({ type: "agent_replied", agent_id: "chelo", text: "Done" });
  });

  it.each([["not json"], [42]])("ignores what it cannot understand: %s", (data) => {
    const { socket, onMessage } = connect();

    socket.receive(data);

    expect(onMessage).not.toHaveBeenCalled();
  });

  it("sends a message once the connection is open", () => {
    const { socket, connection } = connect();
    socket.open();

    const sent = connection.send({ type: "chat_message_sent", agent_id: "chelo", text: "hi" });

    expect(sent).toBe(true);
    expect(JSON.parse(socket.sent[0] ?? "")).toEqual({ type: "chat_message_sent", agent_id: "chelo", text: "hi" });
  });

  it("does not send while it is not open", () => {
    const { socket, connection } = connect();

    const sent = connection.send({ type: "chat_message_sent", agent_id: "chelo", text: "hi" });

    expect(sent).toBe(false);
    expect(socket.sent).toEqual([]);
  });

  it("closes the socket", () => {
    const { socket, connection } = connect();

    connection.close();

    expect(socket.closeCalls).toBe(1);
  });
});

describe("OfficeConnection without a test double", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens the browser's own WebSocket", () => {
    const opened: string[] = [];
    vi.stubGlobal(
      "WebSocket",
      class extends FakeSocket {
        constructor(url: string) {
          super(url);
          opened.push(url);
        }
      },
    );

    new OfficeConnection("ws://server/ws/browser/abc", { onMessage: vi.fn(), onStatus: vi.fn() });

    expect(opened).toEqual(["ws://server/ws/browser/abc"]);
  });
});
