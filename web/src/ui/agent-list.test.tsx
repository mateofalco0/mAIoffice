import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AgentList } from "./agent-list";

afterEach(cleanup);

describe("AgentList", () => {
  it("shows each agent with its status in words", () => {
    render(
      <AgentList
        selectedId="chelo"
        onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage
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
        onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage
        agents={[
          { id: "chelo", status: "idle" },
          { id: "builder", status: "idle" },
        ]}
      />,
    );

    expect(screen.getAllByText("orchestrator")).toHaveLength(1);
  });

  it("shows what each agent is for", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage agents={[{ id: "mailer", status: "idle", description: "Writes email" }]} />);

    expect(screen.getByText("Writes email")).toBeTruthy();
  });

  it("shows the estimated spend and the turns so far", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage agents={[{ id: "chelo", status: "idle", totalCostUsd: 0.114, turns: 2 }]} />);

    expect(screen.getByText(/\$0\.114/)).toBeTruthy();
    expect(screen.getByText(/2 turns/)).toBeTruthy();
    expect(screen.getByText(/estimated/i)).toBeTruthy();
  });

  it("says turn, not turns, for a single one", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage agents={[{ id: "chelo", status: "idle", totalCostUsd: 0.01, turns: 1 }]} />);

    expect(screen.getByText(/1 turn(?!s)/)).toBeTruthy();
  });

  it("shows no spend for an agent that has not reported any", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage agents={[{ id: "chelo", status: "idle" }]} />);

    expect(screen.queryByText(/estimated/i)).toBeNull();
  });

  it("counts zero turns when only the cost is known", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage agents={[{ id: "chelo", status: "idle", totalCostUsd: 0 }]} />);

    expect(screen.getByText(/0 turns/)).toBeTruthy();
  });

  it("lets the user pick who to talk to", () => {
    const onSelect = vi.fn();
    render(
      <AgentList
        selectedId="chelo"
        onSelect={onSelect}
        onDismiss={vi.fn()}
        onNewConversation={vi.fn()}
        canManage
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
        onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage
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
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage />);

      expect(screen.getAllByRole("button", { name: /^Dismiss/ })).toHaveLength(1);
      expect(screen.getByRole("button", { name: "Dismiss mailer" })).toBeTruthy();
    });

    it("asks once more before deleting, and says it cannot be undone", () => {
      const onDismiss = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={onDismiss} onNewConversation={vi.fn()} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "Dismiss mailer" }));

      expect(onDismiss).not.toHaveBeenCalled();
      expect(screen.getByText(/delete mailer for good/i)).toBeTruthy();
    });

    it("dismisses the agent once the user confirms", () => {
      const onDismiss = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={onDismiss} onNewConversation={vi.fn()} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "Dismiss mailer" }));
      fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" }));

      expect(onDismiss).toHaveBeenCalledExactlyOnceWith("mailer");
    });

    it("does nothing when the user changes their mind", () => {
      const onDismiss = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={onDismiss} onNewConversation={vi.fn()} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "Dismiss mailer" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

      expect(onDismiss).not.toHaveBeenCalled();
      expect(screen.queryByText(/delete mailer for good/i)).toBeNull();
    });

    it("cannot dismiss while the connector is away", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage={false} />);

      expect(screen.getByRole("button", { name: "Dismiss mailer" }).hasAttribute("disabled")).toBe(true);
    });
  });

  describe("starting a fresh conversation", () => {
    const agents = [
      { id: "chelo", status: "idle" },
      { id: "mailer", status: "idle" },
    ] as const;

    it("offers it for every agent, chelo included", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage />);

      expect(screen.getAllByRole("button", { name: /^New conversation/ })).toHaveLength(2);
    });

    it("asks for it with the agent's name", () => {
      const onNewConversation = vi.fn();
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={onNewConversation} canManage />);

      fireEvent.click(screen.getByRole("button", { name: "New conversation with mailer" }));

      expect(onNewConversation).toHaveBeenCalledExactlyOnceWith("mailer");
    });

    it("cannot be asked for while the connector is away", () => {
      render(<AgentList agents={agents} selectedId="chelo" onSelect={vi.fn()} onDismiss={vi.fn()} onNewConversation={vi.fn()} canManage={false} />);

      expect(screen.getByRole("button", { name: "New conversation with chelo" }).hasAttribute("disabled")).toBe(true);
    });
  });
});
