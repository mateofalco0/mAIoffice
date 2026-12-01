import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FakeSocket } from "../test-support/fake-socket";
import { App } from "./app";

afterEach(cleanup);

function mount(pairingCode: string | null = "abc"): { sockets: FakeSocket[] } {
  const sockets: FakeSocket[] = [];
  render(
    <App
      serverUrl="ws://server"
      pairingCode={pairingCode}
      socketFactory={(url) => {
        const socket = new FakeSocket(url);
        sockets.push(socket);
        return socket;
      }}
    />,
  );
  return { sockets };
}

function lastSocket(sockets: FakeSocket[]): FakeSocket {
  const socket = sockets.at(-1);
  if (socket === undefined) throw new Error("no connection was made");
  return socket;
}

describe("App", () => {
  it("shows chelo from the start, before anything is connected", () => {
    mount();

    expect(screen.getByText("chelo")).toBeTruthy();
    expect(screen.getByText("Connecting…")).toBeTruthy();
  });

  it("connects to the server with the pairing code", () => {
    const { sockets } = mount("my code");

    expect(lastSocket(sockets).url).toBe("ws://server/ws/browser/my%20code");
  });

  it("tells the user when there is no pairing code and does not connect", () => {
    const { sockets } = mount(null);

    expect(screen.getByText(/pairing code/i)).toBeTruthy();
    expect(sockets).toEqual([]);
  });

  it("shows the connection state", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);

    act(() => { socket.open(); });
    expect(screen.getByText("Connected")).toBeTruthy();

    act(() => { socket.close(); });
    expect(screen.getByText("Disconnected")).toBeTruthy();
  });

  it("shows the status that the connector reports", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => { socket.open(); });

    act(() => { socket.receive(JSON.stringify({ type: "agent_status_changed", agent_id: "chelo", status: "working" })); },
    );

    expect(screen.getByText("Working")).toBeTruthy();
  });

  it("sends the user's message to chelo and shows it in the chat", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => { socket.open(); });

    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "build the login" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(JSON.parse(socket.sent[0] ?? "")).toEqual({
      type: "chat_message_sent",
      agent_id: "chelo",
      text: "build the login",
    });
    expect(screen.getByText("build the login")).toBeTruthy();
  });

  it("shows chelo's reply in the chat", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => { socket.open(); });

    act(() => { socket.receive(JSON.stringify({ type: "agent_replied", agent_id: "chelo", text: "Done" })); });

    expect(screen.getByText("Done")).toBeTruthy();
  });

  it("does not show a message that could not be sent", () => {
    const { sockets } = mount();
    lastSocket(sockets);

    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "lost" } });
    fireEvent.submit(screen.getByRole("form", { name: "Chat" }));

    expect(screen.queryByText("lost")).toBeNull();
  });

  it("closes the connection when the page goes away", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);

    cleanup();

    expect(socket.closeCalls).toBe(1);
  });
});
