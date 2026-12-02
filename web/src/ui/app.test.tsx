import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENE_HEIGHT, SCENE_WIDTH, deskPosition, roomOf } from "../scene/layout";
import { FakeContext } from "../test-support/fake-context";
import { FakeSocket } from "../test-support/fake-socket";
import { App } from "./app";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function mount(chime: () => void = vi.fn()): { sockets: FakeSocket[]; onUnauthorized: ReturnType<typeof vi.fn> } {
  const sockets: FakeSocket[] = [];
  const onUnauthorized = vi.fn();
  render(
    <App
      serverUrl="ws://server"
      onUnauthorized={onUnauthorized}
      account={<p>ana@example.com</p>}
      chime={chime}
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
        JSON.stringify({ type: "agents_listed", agents: [{ name: "mailer", description: "Mail", sector: 0 }] }),
      );
    });
    fireEvent.click(screen.getByRole("button", { name: "mailer" }));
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

  it("asks for the agents again once the connector is online, because the first request may have found nobody", () => {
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

    const asks = socket.sent.map((raw) => JSON.parse(raw) as { type: string });
    expect(asks.filter((message) => message.type === "agents_list_requested")).toHaveLength(2);
  });

  it("does not ask for the agents again when the connector goes away", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(JSON.stringify({ type: "connector_status_changed", online: false }));
    });

    expect(socket.sent).toHaveLength(1);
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

    expect(screen.getByRole("option", { name: "Sales (0 of 5)" })).toBeTruthy();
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

    expect(screen.getByRole("option", { name: "Inbox (1 of 5)" })).toBeTruthy();
  });

  it("opens a window to teach an agent, filled with what it was made from", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(
        JSON.stringify({
          type: "agents_listed",
          agents: [{ name: "mailer", description: "Writes email", sector: 1, model: "haiku", tools: ["Read"], instructions: "Draft emails.", max_turns: null, connectors: [] }],
        }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Teach mailer" }));

    expect(screen.getByRole("dialog", { name: "Teach mailer" })).toBeTruthy();
    expect(screen.getByLabelText<HTMLTextAreaElement>("Instructions").value).toBe("Draft emails.");
  });

  it("sends what the agent was taught and closes the window", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(
        JSON.stringify({
          type: "agents_listed",
          agents: [{ name: "mailer", description: "Writes email", sector: 1, model: "haiku", tools: ["Read"], instructions: "Draft emails.", max_turns: null, connectors: [] }],
        }),
      );
    });
    fireEvent.click(screen.getByRole("button", { name: "Teach mailer" }));

    fireEvent.change(screen.getByLabelText("Instructions"), { target: { value: "Draft short emails." } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toMatchObject({
      type: "agent_update_requested",
      name: "mailer",
      instructions: "Draft short emails.",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the teaching window with its own button", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(JSON.stringify({ type: "agents_listed", agents: [{ name: "mailer", description: "Mail", sector: 1 }] }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Teach mailer" }));

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the teaching window if the agent being taught is dismissed meanwhile", () => {
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(JSON.stringify({ type: "agents_listed", agents: [{ name: "mailer", description: "Mail", sector: 1 }] }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Teach mailer" }));

    act(() => {
      socket.receive(JSON.stringify({ type: "agent_dismissed", name: "mailer" }));
    });

    expect(screen.queryByRole("dialog")).toBeNull();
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

  it("shows only the conversation with the agent the user picked", () => {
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
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "hello chelo" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    fireEvent.click(screen.getByRole("button", { name: "mailer" }));
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "check my inbox" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByText("check my inbox")).toBeTruthy();
    expect(screen.queryByText("hello chelo")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "chelo" }));
    expect(screen.getByText("hello chelo")).toBeTruthy();
    expect(screen.queryByText("check my inbox")).toBeNull();
  });

  it("opens chelo's conversation when the agent being talked to is dismissed", () => {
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
    fireEvent.click(screen.getByRole("button", { name: "mailer" }));
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "check my inbox" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    act(() => {
      socket.receive(JSON.stringify({ type: "agent_dismissed", name: "mailer" }));
    });

    expect(screen.getByText(/Talking to/).textContent).toContain("chelo");
    expect(screen.queryByText("check my inbox")).toBeNull();
    expect(screen.getByText("Agent mailer was dismissed.")).toBeTruthy();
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

  describe("the sound when an agent finishes", () => {
    function status(socket: FakeSocket, agentId: string, state: string): void {
      act(() => {
        socket.receive(JSON.stringify({ type: "agent_status_changed", agent_id: agentId, status: state }));
      });
    }

    function opened(chime: () => void): FakeSocket {
      const { sockets } = mount(chime);
      const socket = lastSocket(sockets);
      act(() => {
        socket.open();
      });
      act(() => {
        socket.receive(JSON.stringify({ type: "agents_listed", agents: [{ name: "mailer", description: "Mail", sector: 0 }] }));
      });
      return socket;
    }

    it("plays when an agent that was working becomes idle", () => {
      const chime = vi.fn();
      const socket = opened(chime);

      status(socket, "mailer", "working");
      expect(chime).not.toHaveBeenCalled();
      status(socket, "mailer", "idle");

      expect(chime).toHaveBeenCalledOnce();
    });

    it("does not play for an agent that was only waiting for the user", () => {
      const chime = vi.fn();
      const socket = opened(chime);

      status(socket, "mailer", "working");
      status(socket, "mailer", "waiting_for_input");

      expect(chime).not.toHaveBeenCalled();
    });

    it("does not play for an agent that is idle and stays idle", () => {
      const chime = vi.fn();
      const socket = opened(chime);

      status(socket, "mailer", "idle");

      expect(chime).not.toHaveBeenCalled();
    });

    it("stays quiet for an agent the user muted, and not for the others", () => {
      const chime = vi.fn();
      const socket = opened(chime);
      fireEvent.click(screen.getByRole("button", { name: "Mute sound for mailer" }));

      status(socket, "mailer", "working");
      status(socket, "mailer", "idle");
      expect(chime).not.toHaveBeenCalled();
      status(socket, "chelo", "working");
      status(socket, "chelo", "idle");

      expect(chime).toHaveBeenCalledOnce();
    });

    it("stays quiet for everyone while the sound is off, and plays again when it is back on", () => {
      const chime = vi.fn();
      const socket = opened(chime);
      fireEvent.click(screen.getByRole("button", { name: "Turn sound off" }));

      status(socket, "mailer", "working");
      status(socket, "mailer", "idle");
      expect(chime).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Turn sound on" }));
      status(socket, "mailer", "working");
      status(socket, "mailer", "idle");

      expect(chime).toHaveBeenCalledOnce();
    });

    it("says whether the sound is on", () => {
      mount();

      expect(screen.getByRole("button", { name: "Turn sound off" }).getAttribute("aria-pressed")).toBe("true");
    });

    it("remembers what the user chose the next time the page opens", () => {
      mount();
      fireEvent.click(screen.getByRole("button", { name: "Turn sound off" }));
      cleanup();

      mount();

      expect(screen.getByRole("button", { name: "Turn sound on" })).toBeTruthy();
    });

    it("starts with the sound on when nothing can be remembered", () => {
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw new Error("storage is blocked");
      });
      try {
        mount();

        expect(screen.getByRole("button", { name: "Turn sound off" })).toBeTruthy();
      } finally {
        vi.restoreAllMocks();
      }
    });
  });
});

describe("App, moving agents", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("asks to move an agent that is dragged onto another sector", () => {
    let pending: ((time: number) => void)[] = [];
    const runFrame = () => {
      const callbacks = pending;
      pending = [];
      for (const callback of callbacks) callback(0);
    };
    vi.stubGlobal("requestAnimationFrame", (callback: (time: number) => void) => pending.push(callback));
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
    // With less motion everyone is at their desk from the first frame.
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(new FakeContext() as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT));
    vi.spyOn(HTMLCanvasElement.prototype, "clientWidth", "get").mockReturnValue(SCENE_WIDTH);
    vi.spyOn(HTMLCanvasElement.prototype, "clientHeight", "get").mockReturnValue(SCENE_HEIGHT);
    const { sockets } = mount();
    const socket = lastSocket(sockets);
    act(() => {
      socket.open();
    });
    act(() => {
      socket.receive(JSON.stringify({ type: "agents_listed", agents: [{ name: "mailer", description: "Mail", sector: 0 }] }));
    });
    act(runFrame);
    // Chelo is listed first, so mailer is the first at a desk of the first room.
    const desk = deskPosition(0, 0);
    const from = { x: desk.x + 16, y: desk.y + 5 };
    const to = roomOf(3);
    const canvas = screen.getByRole("img", { name: /office/i });

    fireEvent.pointerDown(canvas, { clientX: from.x, clientY: from.y });
    fireEvent.pointerUp(canvas, { clientX: to.x + 90, clientY: to.y + 60 });

    expect(JSON.parse(socket.sent.at(-1) ?? "")).toEqual({ type: "agent_move_requested", name: "mailer", sector: 3 });
  });
});
