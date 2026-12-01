import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountError } from "../domain/account-error";
import { AccountMenu } from "./account-menu";

afterEach(cleanup);

describe("AccountMenu", () => {
  it("says who is signed in and can sign out", () => {
    const onSignOut = vi.fn();
    render(
      <AccountMenu email="ana@example.com" serverUrl="ws://server" onSignOut={onSignOut} createConnectorToken={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(screen.getByText("ana@example.com")).toBeTruthy();
    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it("shows a new connector token once, with the command that uses it", async () => {
    const create = vi.fn(() => Promise.resolve("tok-abc"));
    render(<AccountMenu email="a@b.co" serverUrl="ws://server:8000" onSignOut={vi.fn()} createConnectorToken={create} />);

    fireEvent.click(screen.getByRole("button", { name: "Connector token" }));

    const command = await screen.findByText(/OFFICE_CONNECTOR_TOKEN=tok-abc/);
    expect(command.textContent).toContain("--server ws://server:8000");
    expect(screen.getByText(/only time/i)).toBeTruthy();
  });

  it("says why a token could not be made", async () => {
    const create = vi.fn(() => Promise.reject(new AccountError("You are not signed in.", 401)));
    render(<AccountMenu email="a@b.co" serverUrl="ws://server" onSignOut={vi.fn()} createConnectorToken={create} />);

    fireEvent.click(screen.getByRole("button", { name: "Connector token" }));

    expect((await screen.findByRole("alert")).textContent).toBe("You are not signed in.");
  });

  it("says so when something unexpected goes wrong", async () => {
    const create = vi.fn(() => Promise.reject(new Error("boom")));
    render(<AccountMenu email="a@b.co" serverUrl="ws://server" onSignOut={vi.fn()} createConnectorToken={create} />);

    fireEvent.click(screen.getByRole("button", { name: "Connector token" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/could not make a token/i);
  });
});
