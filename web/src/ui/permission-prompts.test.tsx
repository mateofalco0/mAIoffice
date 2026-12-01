import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PermissionPrompts } from "./permission-prompts";

afterEach(cleanup);

const WRITE = { requestId: "r-1", agentId: "mailer", toolName: "Write", summary: "/work/note.txt" };
const BASH = { requestId: "r-2", agentId: "builder", toolName: "Bash", summary: "rm -rf build" };

describe("PermissionPrompts", () => {
  it("shows nothing when nobody is waiting for an answer", () => {
    render(<PermissionPrompts requests={[]} onAnswer={vi.fn()} />);

    expect(screen.queryByRole("list", { name: "Permission requests" })).toBeNull();
  });

  it("says who wants to do what", () => {
    render(<PermissionPrompts requests={[WRITE]} onAnswer={vi.fn()} />);

    expect(screen.getByText("mailer")).toBeTruthy();
    expect(screen.getByText(/wants to use/)).toBeTruthy();
    expect(screen.getByText("Write")).toBeTruthy();
    expect(screen.getByText("/work/note.txt")).toBeTruthy();
  });

  it("sends the user's choice for that request and no other", () => {
    const onAnswer = vi.fn();
    render(<PermissionPrompts requests={[WRITE, BASH]} onAnswer={onAnswer} />);
    const second = screen.getAllByRole("listitem")[1];
    if (second === undefined) throw new Error("the second request is missing");

    fireEvent.click(within(second).getByRole("button", { name: "Deny" }));
    fireEvent.click(within(second).getByRole("button", { name: "Allow" }));

    expect(onAnswer).toHaveBeenNthCalledWith(1, "r-2", false);
    expect(onAnswer).toHaveBeenNthCalledWith(2, "r-2", true);
  });
});
