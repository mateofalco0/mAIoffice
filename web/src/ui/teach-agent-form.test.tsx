import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentView } from "../domain/agent-view";
import { TeachAgentForm } from "./teach-agent-form";

afterEach(cleanup);

const SECTORS = ["Development", "Inbox", "Documents", "General"];
const MAILER: AgentView = {
  id: "mailer",
  status: "idle",
  description: "Writes email",
  sector: 1,
  model: "haiku",
  tools: ["Read", "Grep", "Glob"],
  instructions: "Draft emails.",
  maxTurns: 5,
  connectors: ["gmail"],
};

function renderForm(agent: AgentView = MAILER, extra: { canTeach?: boolean; occupancy?: number[] } = {}) {
  const onTeach = vi.fn();
  render(
    <TeachAgentForm
      agent={agent}
      canTeach={extra.canTeach ?? true}
      onTeach={onTeach}
      sectors={SECTORS}
      occupancy={extra.occupancy ?? [0, 1, 0, 0]}
    />,
  );
  return onTeach;
}

describe("TeachAgentForm", () => {
  it("shows what the agent was made from", () => {
    renderForm();

    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("mailer");
    expect(screen.getByLabelText<HTMLInputElement>("Description").value).toBe("Writes email");
    expect(screen.getByLabelText<HTMLTextAreaElement>("Instructions").value).toBe("Draft emails.");
    expect(screen.getByLabelText<HTMLSelectElement>("Model").value).toBe("haiku");
    expect(screen.getByLabelText<HTMLSelectElement>("Sector").value).toBe("1");
    expect(screen.getByLabelText<HTMLInputElement>("Max turns (optional)").value).toBe("5");
    expect(screen.getByText("Connected apps: Gmail")).toBeTruthy();
  });

  it("does not let the name change, because the name is how the agent is found", () => {
    renderForm();

    expect(screen.getByLabelText<HTMLInputElement>("Name").readOnly).toBe(true);
  });

  it("sends everything that was changed", () => {
    const onTeach = renderForm();

    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Writes careful email" } });
    fireEvent.change(screen.getByLabelText("Instructions"), { target: { value: "Draft short emails." } });
    fireEvent.change(screen.getByLabelText("Sector"), { target: { value: "2" } });
    fireEvent.click(screen.getByLabelText("Google Sheets"));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onTeach).toHaveBeenCalledExactlyOnceWith({
      type: "agent_update_requested",
      name: "mailer",
      description: "Writes careful email",
      tools: ["Read", "Grep", "Glob"],
      model: "haiku",
      instructions: "Draft short emails.",
      max_turns: 5,
      sector: 2,
      connectors: ["gmail", "google-sheets"],
    });
  });

  it("keeps the values after saving, because the agent is still the same one", () => {
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(screen.getByLabelText<HTMLInputElement>("Description").value).toBe("Writes email");
  });

  it("explains what is missing and sends nothing", () => {
    const onTeach = renderForm();

    fireEvent.change(screen.getByLabelText("Instructions"), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onTeach).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/instructions/i);
  });

  it("lets the agent stay in its own sector when every desk of it is taken", () => {
    renderForm(MAILER, { occupancy: [0, 5, 0, 0] });

    const own = screen.getByRole<HTMLOptionElement>("option", { name: "Inbox (5 of 5)" });

    expect(own.disabled).toBe(false);
  });

  it("still does not let it move into another sector that is full", () => {
    renderForm(MAILER, { occupancy: [5, 1, 0, 0] });

    expect(screen.getByRole<HTMLOptionElement>("option", { name: "Development (5 of 5)" }).disabled).toBe(true);
  });

  it("offers to keep a model or a tool list that the form has no choice for", () => {
    const onTeach = renderForm({ ...MAILER, model: "claude-opus-5-5", tools: ["Read", "Bash"] });

    expect(screen.getByRole("option", { name: "Keep: claude-opus-5-5" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Keep: Read, Bash" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onTeach).toHaveBeenCalledWith(
      expect.objectContaining({ model: "claude-opus-5-5", tools: ["Read", "Bash"] }),
    );
  });

  it("cannot save while there is no connection", () => {
    renderForm(MAILER, { canTeach: false });

    expect(screen.getByRole("button", { name: "Save changes" }).hasAttribute("disabled")).toBe(true);
  });

  it("goes back to keeping the tools the agent has after looking at the other choices", () => {
    const onTeach = renderForm({ ...MAILER, tools: ["Read", "Bash"] });

    fireEvent.change(screen.getByLabelText("Tools"), { target: { value: "edit" } });
    fireEvent.change(screen.getByLabelText("Tools"), { target: { value: "current" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onTeach).toHaveBeenCalledWith(expect.objectContaining({ tools: ["Read", "Bash"] }));
  });

  it("teaches an agent written by hand that was never placed in a sector, from the first one", () => {
    const onTeach = renderForm({ id: "hand", status: "idle", description: "By hand", instructions: "Do things." });

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onTeach).toHaveBeenCalledWith(expect.objectContaining({ name: "hand", sector: 0 }));
  });
});
