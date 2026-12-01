import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateAgentForm } from "./create-agent-form";

afterEach(cleanup);

const SECTORS = ["Development", "Inbox", "Documents", "General"];
const EMPTY = [0, 0, 0, 0];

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
    render(<CreateAgentForm canCreate onCreate={onCreate} sectors={SECTORS} occupancy={EMPTY} />);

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
      sector: 0,
      connectors: false,
      fresh_each_task: false,
    });
  });

  it("lets the user pick a cheaper model, more tools and a turn limit", () => {
    const onCreate = vi.fn();
    render(<CreateAgentForm canCreate onCreate={onCreate} sectors={SECTORS} occupancy={EMPTY} />);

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
    render(<CreateAgentForm canCreate onCreate={onCreate} sectors={SECTORS} occupancy={EMPTY} />);

    fill("Name", "Bad Name");
    submit();

    expect(onCreate).not.toHaveBeenCalled();
    expect(screen.getByText(/lowercase words joined by hyphens/)).toBeTruthy();
    expect(screen.getByText("Describe what the agent is for.")).toBeTruthy();
    expect(screen.getByText("Write the instructions the agent follows.")).toBeTruthy();
  });

  it("clears the form and the errors after a successful creation", () => {
    render(<CreateAgentForm canCreate onCreate={vi.fn()} sectors={SECTORS} occupancy={EMPTY} />);
    submit();
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);

    fillValidDraft();
    submit();

    expect(screen.queryAllByRole("alert")).toEqual([]);
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("");
  });

  it("cannot create while there is no connection", () => {
    render(<CreateAgentForm canCreate={false} onCreate={vi.fn()} sectors={SECTORS} occupancy={EMPTY} />);

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Create agent" }).disabled).toBe(true);
  });

  describe("the sector and the extras", () => {
    it("offers the four sectors by name, with how many desks each has taken", () => {
      render(<CreateAgentForm canCreate onCreate={vi.fn()} sectors={SECTORS} occupancy={[1, 0, 3, 0]} />);

      const options = screen.getAllByRole("option").map((option) => option.textContent);

      expect(options).toContain("Development (1 of 4)");
      expect(options).toContain("Documents (3 of 4)");
    });

    it("counts a sector it has no number for as having no desks taken", () => {
      render(<CreateAgentForm canCreate onCreate={vi.fn()} sectors={SECTORS} occupancy={[]} />);

      expect(screen.getByRole("option", { name: "General (0 of 4)" })).toBeTruthy();
    });

    it("does not let the user pick a sector that has no free desk", () => {
      render(<CreateAgentForm canCreate onCreate={vi.fn()} sectors={SECTORS} occupancy={[4, 0, 0, 0]} />);

      const full = screen.getByRole<HTMLOptionElement>("option", { name: "Development (4 of 4)" });

      expect(full.disabled).toBe(true);
    });

    it("starts on the first sector that has room", () => {
      const onCreate = vi.fn();
      render(<CreateAgentForm canCreate onCreate={onCreate} sectors={SECTORS} occupancy={[4, 4, 1, 0]} />);

      fillValidDraft();
      submit();

      expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ sector: 2 }));
    });

    it("sends the sector the user picked", () => {
      const onCreate = vi.fn();
      render(<CreateAgentForm canCreate onCreate={onCreate} sectors={SECTORS} occupancy={EMPTY} />);

      fillValidDraft();
      fill("Sector", "3");
      submit();

      expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ sector: 3 }));
    });

    it("keeps the connected apps and the fresh start off unless the user asks", () => {
      render(<CreateAgentForm canCreate onCreate={vi.fn()} sectors={SECTORS} occupancy={EMPTY} />);

      expect(screen.getByLabelText<HTMLInputElement>("Connected apps (Gmail, Drive)").checked).toBe(false);
      expect(screen.getByLabelText<HTMLInputElement>("Start fresh after each task").checked).toBe(false);
    });

    it("sends the connected apps and the fresh start when the user asks for them", () => {
      const onCreate = vi.fn();
      render(<CreateAgentForm canCreate onCreate={onCreate} sectors={SECTORS} occupancy={EMPTY} />);

      fillValidDraft();
      fireEvent.click(screen.getByLabelText("Connected apps (Gmail, Drive)"));
      fireEvent.click(screen.getByLabelText("Start fresh after each task"));
      submit();

      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({ connectors: true, fresh_each_task: true }),
      );
    });

    it("says what each extra costs or saves", () => {
      render(<CreateAgentForm canCreate onCreate={vi.fn()} sectors={SECTORS} occupancy={EMPTY} />);

      expect(screen.getByText(/costs context in every session/i)).toBeTruthy();
      expect(screen.getByText(/saves tokens on long jobs/i)).toBeTruthy();
    });
  });
});
