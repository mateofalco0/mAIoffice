import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentView } from "../domain/agent-view";
import { AgentList } from "./agent-list";

afterEach(cleanup);

const SECTORS = ["Development", "Inbox", "Documents", "General"];

describe("AgentList", () => {
  it("shows each agent with its status in words", () => {
    render(
      <AgentList
        selectedId="chelo"
        onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage
        agents={[
          { id: "chelo", status: "idle" },
          { id: "builder", status: "working" },
          { id: "reviewer", status: "waiting_for_input" },
        ]}
      />,
    );

    expect(screen.getByText("Idle")).toBeTruthy();
    expect(screen.getByText("Working")).toBeTruthy();
    expect(screen.getByText("Waiting for you")).toBeTruthy();
  });

  it("marks chelo as the orchestrator and nobody else", () => {
    render(
      <AgentList
        selectedId="chelo"
        onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage
        agents={[
          { id: "chelo", status: "idle" },
          { id: "builder", status: "idle" },
        ]}
      />,
    );

    expect(screen.getAllByText("orchestrator")).toHaveLength(1);
  });

  it("shows what each agent is for", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage agents={[{ id: "mailer", status: "idle", description: "Writes email" }]} />);

    expect(screen.getByText("Writes email")).toBeTruthy();
  });

  it("shows the estimated spend and the turns so far", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage agents={[{ id: "chelo", status: "idle", totalCostUsd: 0.114, turns: 2 }]} />);

    expect(screen.getByText(/\$0\.114/)).toBeTruthy();
    expect(screen.getByText(/2 turns/)).toBeTruthy();
    expect(screen.getByText(/estimated/i)).toBeTruthy();
  });

  it("says turn, not turns, for a single one", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage agents={[{ id: "chelo", status: "idle", totalCostUsd: 0.01, turns: 1 }]} />);

    expect(screen.getByText(/1 turn(?!s)/)).toBeTruthy();
  });

  it("shows no spend for an agent that has not reported any", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage agents={[{ id: "chelo", status: "idle" }]} />);

    expect(screen.queryByText(/estimated/i)).toBeNull();
  });

  it("counts zero turns when only the cost is known", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage agents={[{ id: "chelo", status: "idle", totalCostUsd: 0 }]} />);

    expect(screen.getByText(/0 turns/)).toBeTruthy();
  });

  it("lets the user pick who to talk to", () => {
    const onSelect = vi.fn();
    render(
      <AgentList
        selectedId="chelo"
        onSelect={onSelect}
        onDismiss={vi.fn()}
        onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()}
        sectors={SECTORS} canManage
        agents={[
          { id: "chelo", status: "idle" },
          { id: "mailer", status: "idle" },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "mailer" }));

    expect(onSelect).toHaveBeenCalledWith("mailer");
  });

  it("marks the agent that is being talked to", () => {
    render(
      <AgentList
        selectedId="mailer"
        onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage
        agents={[
          { id: "chelo", status: "idle" },
          { id: "mailer", status: "idle" },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: "mailer" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "chelo" }).getAttribute("aria-pressed")).toBe("false");
  });

  describe("dismissing", () => {
    const agents = [
      { id: "chelo", status: "idle" },
      { id: "mailer", status: "idle" },
    ] as const;

    it("offers to dismiss every agent except chelo", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      expect(screen.getAllByRole("button", { name: /^Dismiss/ })).toHaveLength(1);
      expect(screen.getByRole("button", { name: "Dismiss mailer" })).toBeTruthy();
    });

    it("asks once more before deleting, and says it cannot be undone", () => {
      const onDismiss = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={onDismiss} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "Dismiss mailer" }));

      expect(onDismiss).not.toHaveBeenCalled();
      expect(screen.getByText(/delete mailer for good/i)).toBeTruthy();
      expect(screen.getByRole("dialog", { name: "Dismiss mailer?" })).toBeTruthy();
    });

    it("closes the question once the user has answered it", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "Dismiss mailer" }));
      fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" }));

      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("closes the question with its own close button too", () => {
      const onDismiss = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={onDismiss} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "Dismiss mailer" }));
      fireEvent.click(screen.getByRole("button", { name: "Close" }));

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(onDismiss).not.toHaveBeenCalled();
    });

    it("dismisses the agent once the user confirms", () => {
      const onDismiss = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={onDismiss} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "Dismiss mailer" }));
      fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" }));

      expect(onDismiss).toHaveBeenCalledExactlyOnceWith("mailer");
    });

    it("does nothing when the user changes their mind", () => {
      const onDismiss = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={onDismiss} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "Dismiss mailer" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

      expect(onDismiss).not.toHaveBeenCalled();
      expect(screen.queryByText(/delete mailer for good/i)).toBeNull();
    });

    it("cannot dismiss while the connector is away", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage={false} />);

      expect(screen.getByRole("button", { name: "Dismiss mailer" }).hasAttribute("disabled")).toBe(true);
    });
  });

  describe("starting a fresh conversation", () => {
    const agents = [
      { id: "chelo", status: "idle" },
      { id: "mailer", status: "idle" },
    ] as const;

    it("offers it for every agent, chelo included", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      expect(screen.getAllByRole("button", { name: /^New conversation/ })).toHaveLength(2);
    });

    it("asks for it with the agent's name", () => {
      const onNewConversation = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={onNewConversation} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "New conversation with mailer" }));

      expect(onNewConversation).toHaveBeenCalledExactlyOnceWith("mailer");
    });

    it("cannot be asked for while the connector is away", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage={false} />);

      expect(screen.getByRole("button", { name: "New conversation with chelo" }).hasAttribute("disabled")).toBe(true);
    });
  });

  describe("where each agent works and how full its context is", () => {
    function renderList(agents: readonly AgentView[]): void {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);
    }

    it("names the sector of each agent, and none for chelo", () => {
      renderList([
        { id: "chelo", status: "idle", sector: 0 },
        { id: "mailer", status: "idle", sector: 1 },
      ]);

      expect(screen.getAllByText("Inbox")).toHaveLength(1);
      expect(screen.queryByText("Development")).toBeNull();
    });

    it("names the first sector for an agent nobody placed", () => {
      renderList([{ id: "mailer", status: "idle" }]);

      expect(screen.getByText("Development")).toBeTruthy();
    });

    it("shows how full the context is as a gauge with the numbers beside it", () => {
      renderList([{ id: "chelo", status: "idle", contextTokens: 250_000, contextWindow: 1_000_000 }]);

      const gauge = screen.getByRole("meter", { name: "Context used by chelo" });

      expect(gauge.getAttribute("aria-valuenow")).toBe("25");
      expect(gauge.getAttribute("data-level")).toBe("low");
      expect(screen.getByText("Context 25% · 250k of 1M")).toBeTruthy();
    });

    it("warns as the context fills up", () => {
      renderList([{ id: "chelo", status: "idle", contextTokens: 850_000, contextWindow: 1_000_000 }]);

      expect(screen.getByRole("meter").getAttribute("data-level")).toBe("high");
    });

    it("shows no gauge until it knows how big the window is", () => {
      renderList([{ id: "chelo", status: "idle", contextTokens: 5000, contextWindow: 0 }]);

      expect(screen.queryByRole("meter")).toBeNull();
    });
  });

  describe("teaching", () => {
    const agents = [
      { id: "chelo", status: "idle" },
      { id: "mailer", status: "idle" },
    ] as const;

    it("offers to teach every agent except chelo", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      expect(screen.getAllByRole("button", { name: /^Teach/ })).toHaveLength(1);
      expect(screen.getByRole("button", { name: "Teach mailer" })).toBeTruthy();
    });

    it("asks to teach the agent that was picked", () => {
      const onTeach = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={onTeach} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "Teach mailer" }));

      expect(onTeach).toHaveBeenCalledExactlyOnceWith("mailer");
    });

    it("cannot teach while the connector is away", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={[]} onToggleSound={vi.fn()} sectors={SECTORS} canManage={false} />);

      expect(screen.getByRole("button", { name: "Teach mailer" }).hasAttribute("disabled")).toBe(true);
    });
  });

  describe("the sound when an agent finishes", () => {
    const agents = [
      { id: "chelo", status: "idle" },
      { id: "mailer", status: "idle" },
    ] as const;

    function renderWith(muted: readonly string[], onToggleSound = vi.fn()): void {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} onTeach={vi.fn()} mutedAgents={muted} onToggleSound={onToggleSound} sectors={SECTORS} canManage />);
    }

    it("has a button for every agent, chelo included, saying it is on", () => {
      renderWith([]);

      expect(screen.getByRole("button", { name: "Mute sound for chelo" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Mute sound for mailer" }).getAttribute("aria-pressed")).toBe("false");
    });

    it("says when an agent is muted", () => {
      renderWith(["mailer"]);

      const button = screen.getByRole("button", { name: "Unmute sound for mailer" });

      expect(button.getAttribute("aria-pressed")).toBe("true");
      expect(screen.getByRole("button", { name: "Mute sound for chelo" })).toBeTruthy();
    });

    it("toggles the sound of the agent it belongs to", () => {
      const onToggleSound = vi.fn();
      renderWith([], onToggleSound);

      fireEvent.click(screen.getByRole("button", { name: "Mute sound for mailer" }));

      expect(onToggleSound).toHaveBeenCalledExactlyOnceWith("mailer");
    });
  });
});
