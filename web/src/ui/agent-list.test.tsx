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
});
