import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { FakeSocket } from "../test-support/fake-socket";
import { OfficeConnection, type ConnectionHandlers } from "./office-connection";

type Handlers = {
  onMessage: Mock<ConnectionHandlers["onMessage"]>;
  onStatus: Mock<ConnectionHandlers["onStatus"]>;
};

function connect(): { sockets: FakeSocket[]; connection: OfficeConnection } & Handlers {
  const onMessage = vi.fn<ConnectionHandlers["onMessage"]>();
  const onStatus = vi.fn<ConnectionHandlers["onStatus"]>();
  const sockets: FakeSocket[] = [];
  const connection = new OfficeConnection(
    "ws://server/ws/browser",
    { onMessage, onStatus },
    (url) => {
      const socket = new FakeSocket(url);
      sockets.push(socket);
      return socket;
    },
  );
  return { sockets, connection, onMessage, onStatus };
}

function first(sockets: FakeSocket[]): FakeSocket {
  const socket = sockets[0];
  if (socket === undefined) throw new Error("the socket was not created");
  return socket;
}

function statuses(onStatus: Handlers["onStatus"]): string[] {
  return onStatus.mock.calls.map((call) => call[0]);
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("OfficeConnection", () => {
  it("connects to the given address and starts as connecting", () => {
    const { sockets, onStatus } = connect();

    expect(first(sockets).url).toBe("ws://server/ws/browser");
    expect(statuses(onStatus)).toEqual(["connecting"]);
  });

  it("reports when the connection opens", () => {
    const { sockets, onStatus } = connect();

    first(sockets).open();

    expect(statuses(onStatus)).toEqual(["connecting", "open"]);
  });

  it("passes on the messages it understands", () => {
    const { sockets, onMessage } = connect();

    first(sockets).receive(JSON.stringify({ type: "agent_replied", agent_id: "chelo", text: "Done" }));

    expect(onMessage).toHaveBeenCalledWith({ type: "agent_replied", agent_id: "chelo", text: "Done" });
  });

  it.each([["not json"], [42]])("ignores what it cannot understand: %s", (data) => {
    const { sockets, onMessage } = connect();

    first(sockets).receive(data);

    expect(onMessage).not.toHaveBeenCalled();
  });

  it("sends a message once the connection is open", () => {
    const { sockets, connection } = connect();
    const socket = first(sockets);
    socket.open();

    const sent = connection.send({ type: "chat_message_sent", agent_id: "chelo", text: "hi" });

    expect(sent).toBe(true);
    expect(JSON.parse(socket.sent[0] ?? "")).toEqual({
      type: "chat_message_sent",
      agent_id: "chelo",
      text: "hi",
    });
  });

  it("does not send while it is not open", () => {
    const { sockets, connection } = connect();

    const sent = connection.send({ type: "chat_message_sent", agent_id: "chelo", text: "hi" });

    expect(sent).toBe(false);
    expect(first(sockets).sent).toEqual([]);
  });
});

describe("OfficeConnection when the connection drops", () => {
  it("says it is reconnecting and tries again after a second", () => {
    const { sockets, onStatus } = connect();
    first(sockets).open();

    first(sockets).drop();
    expect(statuses(onStatus)).toEqual(["connecting", "open", "reconnecting"]);

    vi.advanceTimersByTime(999);
    expect(sockets).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(2);
  });

  it("waits longer each time the server stays away, up to a limit", () => {
    const { sockets } = connect();
    const waits: number[] = [];

    for (let attempt = 0; attempt < 7; attempt += 1) {
      const socket = sockets.at(-1);
      if (socket === undefined) throw new Error("no socket");
      socket.drop();
      let waited = 0;
      // Bounded, so a connection that never retries fails the test instead of hanging it.
      for (let second = 0; second < 20 && sockets.length === attempt + 1; second += 1) {
        vi.advanceTimersByTime(1000);
        waited += 1000;
      }
      waits.push(waited);
    }

    expect(waits).toEqual([1000, 2000, 4000, 8000, 15000, 15000, 15000]);
  });

  it("starts the waits over once a connection works again", () => {
    const { sockets } = connect();
    first(sockets).drop();
    vi.advanceTimersByTime(1000);
    sockets[1]?.drop();
    vi.advanceTimersByTime(2000);
    sockets[2]?.open();

    sockets[2]?.drop();
    vi.advanceTimersByTime(999);
    expect(sockets).toHaveLength(3);
    vi.advanceTimersByTime(1);

    expect(sockets).toHaveLength(4);
  });

  it("keeps passing messages and sending them over the new connection", () => {
    const { sockets, connection, onMessage } = connect();
    first(sockets).drop();
    vi.advanceTimersByTime(1000);
    const again = sockets[1];
    if (again === undefined) throw new Error("it did not reconnect");
    again.open();

    again.receive(JSON.stringify({ type: "agent_replied", agent_id: "chelo", text: "back" }));
    const sent = connection.send({ type: "agents_list_requested" });

    expect(onMessage).toHaveBeenCalledOnce();
    expect(sent).toBe(true);
    expect(again.sent).toHaveLength(1);
  });

  it("does not send while it waits to reconnect", () => {
    const { sockets, connection } = connect();
    first(sockets).open();
    first(sockets).drop();

    expect(connection.send({ type: "agents_list_requested" })).toBe(false);
  });

  it.each([4401, 4403])("gives up for good when the server refuses with %i", (code) => {
    const { sockets, onStatus } = connect();

    first(sockets).drop(code);
    vi.advanceTimersByTime(60000);

    expect(statuses(onStatus)).toEqual(["connecting", "unauthorized"]);
    expect(sockets).toHaveLength(1);
  });
});

describe("OfficeConnection when the page closes it", () => {
  it("closes the socket and reports it as closed", () => {
    const { sockets, connection, onStatus } = connect();
    first(sockets).open();

    connection.close();

    expect(first(sockets).closeCalls).toBe(1);
    expect(statuses(onStatus)).toEqual(["connecting", "open", "closed"]);
  });

  it("does not come back on its own afterwards", () => {
    const { sockets, connection } = connect();
    first(sockets).open();

    connection.close();
    vi.advanceTimersByTime(60000);

    expect(sockets).toHaveLength(1);
  });

  it("cancels a reconnection that was already waiting", () => {
    const { sockets, connection } = connect();
    first(sockets).drop();

    connection.close();
    vi.advanceTimersByTime(60000);

    expect(sockets).toHaveLength(1);
  });
});

describe("OfficeConnection without a test double", () => {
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

    new OfficeConnection("ws://server/ws/browser", { onMessage: vi.fn(), onStatus: vi.fn() });

    expect(opened).toEqual(["ws://server/ws/browser"]);
  });
});
