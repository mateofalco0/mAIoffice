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

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toEqual({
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

  it("asks for the agents the user already has as soon as it connects", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);

    act(() => {
      socket.open();
    });

    expect(JSON.parse(socket.sent[0] ?? "")).toEqual({ type: "agents_list_requested" });
  });

  it("shows the agents the connector lists", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });

    act(() => {
      socket.receive(
        JSON.stringify({ type: "agents_listed", agents: [{ name: "mailer", description: "Writes email" }] }),
      );
    });

    expect(screen.getByText("mailer")).toBeTruthy();
    expect(screen.getByText("Writes email")).toBeTruthy();
  });

  it("creates an agent from the form and confirms it in the chat", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "mailer" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Writes email" } });
    fireEvent.change(screen.getByLabelText("Instructions"), { target: { value: "Draft emails." } });
    fireEvent.click(screen.getByRole("button", { name: "Create agent" }));
    act(() => {
      socket.receive(
        JSON.stringify({ type: "agent_created", agent: { name: "mailer", description: "Writes email" } }),
      );
    });

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toMatchObject({ type: "agent_create_requested", name: "mailer" });
    expect(screen.getByText("Agent mailer was created.")).toBeTruthy();
  });

  it("tells the user when an agent could not be created", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });

    act(() => {
      socket.receive(
        JSON.stringify({ type: "agent_creation_failed", name: "mailer", reason: "It already exists." }),
      );
    });

    expect(screen.getByText(/could not be created: It already exists/)).toBeTruthy();
  });

  it("shows what chelo has spent", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });

    act(() => {
      socket.receive(
        JSON.stringify({ type: "agent_usage_reported", agent_id: "chelo", total_cost_usd: 0.114, turns: 2 }),
      );
    });

    expect(screen.getByText(/\$0\.114/)).toBeTruthy();
  });

  it("does not let the user create agents before it is connected", () => {
    mount();

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Create agent" }).disabled).toBe(true);
  });
});
