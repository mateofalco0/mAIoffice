import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatPanel } from "./chat-panel";

afterEach(cleanup);

function type(text: string): void {
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: text } });
}

describe("ChatPanel", () => {
  it("sends the trimmed message and clears the box", () => {
    const onSend = vi.fn();
    render(<ChatPanel recipient="chelo" entries={[]} canSend onSend={onSend} />);

    type("  build the login  ");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(onSend).toHaveBeenCalledWith("build the login");
    expect(screen.getByLabelText<HTMLInputElement>("Message").value).toBe("");
  });

  it("does not send a blank message", () => {
    const onSend = vi.fn();
    render(<ChatPanel recipient="chelo" entries={[]} canSend onSend={onSend} />);

    type("   ");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(onSend).not.toHaveBeenCalled();
  });

  it("cannot send while there is no connection", () => {
    render(<ChatPanel recipient="chelo" entries={[]} canSend={false} onSend={vi.fn()} />);

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Send" }).disabled).toBe(true);
  });

  it("shows who said what", () => {
    render(
      <ChatPanel
        recipient="chelo"
        entries={[
          { author: "user", agentId: "chelo", text: "hello" },
          { author: "agent", agentId: "chelo", text: "hi, I am chelo" },
        ]}
        canSend
        onSend={vi.fn()}
      />,
    );

    expect(screen.getByText("You → chelo:")).toBeTruthy();
    expect(screen.getByText("chelo:")).toBeTruthy();
    expect(screen.getByText("hi, I am chelo")).toBeTruthy();
  });

  it("shows notices from the office without an author", () => {
    render(
      <ChatPanel
        recipient="chelo"
        entries={[{ author: "system", agentId: "mailer", text: "Agent mailer was created." }]}
        canSend
        onSend={vi.fn()}
      />,
    );

    expect(screen.getByText("Agent mailer was created.")).toBeTruthy();
    expect(screen.queryByText("mailer:")).toBeNull();
  });

  it("says who the message will go to", () => {
    render(<ChatPanel recipient="mailer" entries={[]} canSend onSend={vi.fn()} />);

    expect(screen.getByText("mailer", { selector: "strong" })).toBeTruthy();
    expect(screen.getByText(/Talking to/)).toBeTruthy();
  });
});
