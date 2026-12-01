import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeSocket } from "../test-support/fake-socket";
import { App } from "./app";

afterEach(cleanup);

function mount(): { sockets: FakeSocket[]; onUnauthorized: ReturnType<typeof vi.fn> } {
  const sockets: FakeSocket[] = [];
  const onUnauthorized = vi.fn();
  render(
    <App
      serverUrl="ws://server"
      onUnauthorized={onUnauthorized}
      account={<p>ana@example.com</p>}
      socketFactory={(url) => {
        const socket = new FakeSocket(url);
        sockets.push(socket);
        return socket;
      }}
    />,
  );
  return { sockets, onUnauthorized };
}

function openNewAgentForm(): void {
  fireEvent.click(screen.getByRole("button", { name: "New agent" }));
}

function lastSocket(sockets: FakeSocket[]): FakeSocket {
  const socket = sockets.at(-1);
  if (socket === undefined) throw new Error("no connection was made");
  return socket;
}

describe("App", () => {
  it("shows chelo from the start, before anything is connected", () => {
    mount();

    expect(screen.getByRole("button", { name: "chelo" })).toBeTruthy();
    expect(screen.getByText("Connecting…")).toBeTruthy();
  });

  it("connects to the server's page endpoint, which knows who it is by its cookie", () => {
    const { sockets } = mount();

    expect(lastSocket(sockets).url).toBe("ws://server/ws/browser");
  });

  it("shows the account menu it was given", () => {
    mount();

    expect(screen.getByText("ana@example.com")).toBeTruthy();
  });

  it("shows the connection state", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);

    act(() => { socket.open(); });
    expect(screen.getByText("Connected")).toBeTruthy();

    act(() => {
      socket.drop();
    });
    expect(screen.getByText("Reconnecting…")).toBeTruthy();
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

    openNewAgentForm();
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

    openNewAgentForm();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Create agent" }).disabled).toBe(true);
  });

  it("asks the user for a permission and sends the answer", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(
        JSON.stringify({
          type: "permission_requested",
          request_id: "r-1",
          agent_id: "mailer",
          tool_name: "Write",
          summary: "/work/note.txt",
        }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Allow" }));

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toEqual({
      type: "permission_answered",
      request_id: "r-1",
      allowed: true,
    });
  });

  it("takes the request away once the connector says it is resolved", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(
        JSON.stringify({
          type: "permission_requested",
          request_id: "r-1",
          agent_id: "mailer",
          tool_name: "Write",
          summary: "/work/note.txt",
        }),
      );
    });
    act(() => {
      socket.receive(
        JSON.stringify({ type: "permission_resolved", request_id: "r-1", outcome: "allowed" }),
      );
    });

    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
    expect(screen.getByText("Permission for Write by mailer was allowed.")).toBeTruthy();
  });

  it("warns the user while the connector is offline and holds back what needs it", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });

    act(() => {
      socket.receive(JSON.stringify({ type: "connector_status_changed", online: false }));
    });

    expect(screen.getByText(/connector is offline/i)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Send" }).disabled).toBe(true);
    openNewAgentForm();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Create agent" }).disabled).toBe(true);
  });

  it("goes back to normal when the connector returns", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(JSON.stringify({ type: "connector_status_changed", online: false }));
    });

    act(() => {
      socket.receive(JSON.stringify({ type: "connector_status_changed", online: true }));
    });

    expect(screen.queryByText(/connector is offline/i)).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Send" }).disabled).toBe(false);
  });

  it("tells the page when the server says the session is over, and says so", () => {
    const { sockets, onUnauthorized } = mount();

    act(() => {
      lastSocket(sockets).drop(4401);
    });

    expect(onUnauthorized).toHaveBeenCalledOnce();
    expect(screen.getByText(/sign in again/i)).toBeTruthy();
  });

  it("does not tell the page about a session that is fine", () => {
    const { sockets, onUnauthorized } = mount();

    act(() => {
      lastSocket(sockets).open();
    });

    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("asks for the agent list again after it reconnects", () => {
    vi.useFakeTimers();
    try {
      const { sockets } = mount();
      act(() => {
        lastSocket(sockets).open();
        lastSocket(sockets).drop();
      });

      act(() => {
        vi.advanceTimersByTime(1000);
      });
      const again = lastSocket(sockets);
      act(() => {
        again.open();
      });

      expect(sockets).toHaveLength(2);
      expect(JSON.parse(again.sent[0] ?? "")).toEqual({ type: "agents_list_requested" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends the message to the agent the user picked, not always to chelo", () => {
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

    fireEvent.click(screen.getByRole("button", { name: "mailer" }));
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "draft a note" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toEqual({
      type: "chat_message_sent",
      agent_id: "mailer",
      text: "draft a note",
    });
    expect(screen.getByText("You → mailer:")).toBeTruthy();
  });

  it("dismisses an agent after the user confirms, and goes back to chelo", () => {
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
    fireEvent.click(screen.getByRole("button", { name: "mailer" }));

    fireEvent.click(screen.getByRole("button", { name: "Dismiss mailer" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" }));
    act(() => {
      socket.receive(JSON.stringify({ type: "agent_dismissed", name: "mailer" }));
    });

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toEqual({ type: "agent_dismiss_requested", name: "mailer" });
    expect(screen.queryByRole("button", { name: "mailer" })).toBeNull();
    expect(screen.getByRole("button", { name: "chelo" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Agent mailer was dismissed.")).toBeTruthy();
  });

  it("starts a fresh conversation with an agent on request and confirms it in the chat", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });

    fireEvent.click(screen.getByRole("button", { name: "New conversation with chelo" }));
    act(() => {
      socket.receive(JSON.stringify({ type: "conversation_reset", agent_id: "chelo" }));
    });

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toEqual({
      type: "conversation_reset_requested",
      agent_id: "chelo",
    });
    expect(screen.getByText("Started a fresh conversation with chelo.")).toBeTruthy();
  });

  it("goes to the agent the user starts a fresh conversation with", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(
        JSON.stringify({ type: "agents_listed", agents: [{ name: "backend", description: "API", sector: 0 }] }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "New conversation with backend" }));

    expect(screen.getByRole("button", { name: "backend" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "chelo" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("names the rooms with what the connector reports", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(JSON.stringify({ type: "sectors_listed", names: ["Dev", "Mail", "Docs", "Sales"] }));
    });

    openNewAgentForm();

    expect(screen.getByRole("option", { name: "Sales (0 of 4)" })).toBeTruthy();
  });

  it("creates the agent in the sector the user picked and counts its desk", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    openNewAgentForm();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "mailer" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Writes email" } });
    fireEvent.change(screen.getByLabelText("Instructions"), { target: { value: "Draft emails." } });
    fireEvent.change(screen.getByLabelText("Sector"), { target: { value: "2" } });

    fireEvent.click(screen.getByRole("button", { name: "Create agent" }));

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toMatchObject({ name: "mailer", sector: 2 });
  });

  it("shows how many desks each sector has taken", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(
        JSON.stringify({ type: "agents_listed", agents: [{ name: "mailer", description: "Mail", sector: 1 }] }),
      );
    });

    openNewAgentForm();

    expect(screen.getByRole("option", { name: "Inbox (1 of 4)" })).toBeTruthy();
  });

  it("keeps the sectors window out of the way until it is asked for", () => {
    mount();

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renames a sector from its own window", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });

    fireEvent.click(screen.getByRole("button", { name: "Sectors" }));
    fireEvent.change(screen.getByLabelText("Name of sector 2"), { target: { value: "Marketing" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name of sector 2" }));

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toEqual({
      type: "sector_rename_requested",
      slot: 1,
      name: "Marketing",
    });
  });

  it("closes the sectors window with its own button", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Sectors" }));

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("talks to chelo until the user picks someone else", () => {
    mount();

    expect(screen.getByRole("button", { name: "chelo" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps the new agent form out of the way until it is asked for", () => {
    mount();

    expect(screen.queryByLabelText("Name")).toBeNull();
    openNewAgentForm();
    expect(screen.getByLabelText("Name")).toBeTruthy();
  });

  it("folds the form away again once the agent has been requested", () => {
    const { sockets } = mount();
    act(() => {
      lastSocket(sockets).open();
    });
    openNewAgentForm();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "mailer" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Writes email" } });
    fireEvent.change(screen.getByLabelText("Instructions"), { target: { value: "Draft emails." } });

    fireEvent.click(screen.getByRole("button", { name: "Create agent" }));

    expect(screen.queryByLabelText("Name")).toBeNull();
  });

  it("keeps the form open when what was typed has problems", () => {
    const { sockets } = mount();
    act(() => {
      lastSocket(sockets).open();
    });
    openNewAgentForm();

    fireEvent.click(screen.getByRole("button", { name: "Create agent" }));

    expect(screen.getByLabelText("Name")).toBeTruthy();
  });

  it("can fold the form away by hand", () => {
    mount();
    openNewAgentForm();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByLabelText("Name")).toBeNull();
  });

  it("shows only one window at a time", () => {
    mount();
    openNewAgentForm();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Sectors" }));

    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.queryByLabelText("Name")).toBeNull();
  });
});
