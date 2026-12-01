import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AgentList } from "./agent-list";

afterEach(cleanup);

describe("AgentList", () => {
  it("shows each agent with its status in words", () => {
    render(
      <AgentList
        selectedId="chelo"
        onSelect={vi.fn()}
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
        onSelect={vi.fn()}
        agents={[
          { id: "chelo", status: "idle" },
          { id: "builder", status: "idle" },
        ]}
      />,
    );

    expect(screen.getAllByText("orchestrator")).toHaveLength(1);
  });

  it("shows what each agent is for", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} agents={[{ id: "mailer", status: "idle", description: "Writes email" }]} />);

    expect(screen.getByText("Writes email")).toBeTruthy();
  });

  it("shows the estimated spend and the turns so far", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} agents={[{ id: "chelo", status: "idle", totalCostUsd: 0.114, turns: 2 }]} />);

    expect(screen.getByText(/\$0\.114/)).toBeTruthy();
    expect(screen.getByText(/2 turns/)).toBeTruthy();
    expect(screen.getByText(/estimated/i)).toBeTruthy();
  });

  it("says turn, not turns, for a single one", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} agents={[{ id: "chelo", status: "idle", totalCostUsd: 0.01, turns: 1 }]} />);

    expect(screen.getByText(/1 turn(?!s)/)).toBeTruthy();
  });

  it("shows no spend for an agent that has not reported any", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} agents={[{ id: "chelo", status: "idle" }]} />);

    expect(screen.queryByText(/estimated/i)).toBeNull();
  });

  it("counts zero turns when only the cost is known", () => {
    render(<AgentList selectedId="chelo" onSelect={vi.fn()} agents={[{ id: "chelo", status: "idle", totalCostUsd: 0 }]} />);

    expect(screen.getByText(/0 turns/)).toBeTruthy();
  });

  it("lets the user pick who to talk to", () => {
    const onSelect = vi.fn();
    render(
      <AgentList
        selectedId="chelo"
        onSelect={onSelect}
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
        onSelect={vi.fn()}
        agents={[
          { id: "chelo", status: "idle" },
          { id: "mailer", status: "idle" },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: "mailer" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "chelo" }).getAttribute("aria-pressed")).toBe("false");
  });
});
