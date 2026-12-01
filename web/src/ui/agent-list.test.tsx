import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AgentList } from "./agent-list";

afterEach(cleanup);

describe("AgentList", () => {
  it("shows each agent with its status in words", () => {
    render(
      <AgentList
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
        agents={[
          { id: "chelo", status: "idle" },
          { id: "builder", status: "idle" },
        ]}
      />,
    );

    expect(screen.getAllByText("orchestrator")).toHaveLength(1);
  });

  it("shows what each agent is for", () => {
    render(<AgentList agents={[{ id: "mailer", status: "idle", description: "Writes email" }]} />);

    expect(screen.getByText("Writes email")).toBeTruthy();
  });

  it("shows the estimated spend and the turns so far", () => {
    render(<AgentList agents={[{ id: "chelo", status: "idle", totalCostUsd: 0.114, turns: 2 }]} />);

    expect(screen.getByText(/\$0\.114/)).toBeTruthy();
    expect(screen.getByText(/2 turns/)).toBeTruthy();
    expect(screen.getByText(/estimated/i)).toBeTruthy();
  });

  it("says turn, not turns, for a single one", () => {
    render(<AgentList agents={[{ id: "chelo", status: "idle", totalCostUsd: 0.01, turns: 1 }]} />);

    expect(screen.getByText(/1 turn(?!s)/)).toBeTruthy();
  });

  it("shows no spend for an agent that has not reported any", () => {
    render(<AgentList agents={[{ id: "chelo", status: "idle" }]} />);

    expect(screen.queryByText(/estimated/i)).toBeNull();
  });

  it("counts zero turns when only the cost is known", () => {
    render(<AgentList agents={[{ id: "chelo", status: "idle", totalCostUsd: 0 }]} />);

    expect(screen.getByText(/0 turns/)).toBeTruthy();
  });
});
