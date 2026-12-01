import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateAgentForm } from "./create-agent-form";

afterEach(cleanup);

function fill(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fillValidDraft(): void {
  fill("Name", "code-reviewer");
  fill("Description", "Reviews pull requests");
  fill("Instructions", "Review the diff.");
}

function submit(): void {
  fireEvent.click(screen.getByRole("button", { name: "Create agent" }));
}

describe("CreateAgentForm", () => {
  it("creates an agent with safe defaults: sonnet, read-only tools and no turn limit", () => {
    const onCreate = vi.fn();
    render(<CreateAgentForm canCreate onCreate={onCreate} />);

    fillValidDraft();
    submit();

    expect(onCreate).toHaveBeenCalledWith({
      type: "agent_create_requested",
      name: "code-reviewer",
      description: "Reviews pull requests",
      tools: ["Read", "Grep", "Glob"],
      model: "sonnet",
      instructions: "Review the diff.",
      max_turns: null,
    });
  });

  it("lets the user pick a cheaper model, more tools and a turn limit", () => {
    const onCreate = vi.fn();
    render(<CreateAgentForm canCreate onCreate={onCreate} />);

    fillValidDraft();
    fill("Model", "haiku");
    fill("Tools", "all");
    fill("Max turns (optional)", "4");
    submit();

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ model: "haiku", tools: [], max_turns: 4 }),
    );
  });

  it("explains every problem and sends nothing", () => {
    const onCreate = vi.fn();
    render(<CreateAgentForm canCreate onCreate={onCreate} />);

    fill("Name", "Bad Name");
    submit();

    expect(onCreate).not.toHaveBeenCalled();
    expect(screen.getByText(/lowercase words joined by hyphens/)).toBeTruthy();
    expect(screen.getByText("Describe what the agent is for.")).toBeTruthy();
    expect(screen.getByText("Write the instructions the agent follows.")).toBeTruthy();
  });

  it("clears the form and the errors after a successful creation", () => {
    render(<CreateAgentForm canCreate onCreate={vi.fn()} />);
    submit();
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);

    fillValidDraft();
    submit();

    expect(screen.queryAllByRole("alert")).toEqual([]);
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("");
  });

  it("cannot create while there is no connection", () => {
    render(<CreateAgentForm canCreate={false} onCreate={vi.fn()} />);

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Create agent" }).disabled).toBe(true);
  });
});
