import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginScreen } from "./login-screen";

afterEach(cleanup);

function fillIn(email: string, password: string): void {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
}

describe("LoginScreen", () => {
  it("signs in with what was typed", () => {
    const onSubmit = vi.fn();
    render(<LoginScreen busy={false} error={null} onSubmit={onSubmit} />);

    fillIn("ana@example.com", "a good password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(onSubmit).toHaveBeenCalledWith("login", "ana@example.com", "a good password");
  });

  it("creates an account when the user switches to that", () => {
    const onSubmit = vi.fn();
    render(<LoginScreen busy={false} error={null} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole("button", { name: "I need an account" }));
    fillIn("ana@example.com", "a good password");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(onSubmit).toHaveBeenCalledWith("register", "ana@example.com", "a good password");
  });

  it("can switch back to signing in", () => {
    render(<LoginScreen busy={false} error={null} onSubmit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "I need an account" }));
    fireEvent.click(screen.getByRole("button", { name: "I already have an account" }));

    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
  });

  it("does not send an empty form", () => {
    const onSubmit = vi.fn();
    render(<LoginScreen busy={false} error={null} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("explains what went wrong", () => {
    render(<LoginScreen busy={false} error="The email or the password is wrong." onSubmit={vi.fn()} />);

    expect(screen.getByRole("alert").textContent).toBe("The email or the password is wrong.");
  });

  it("holds the button while it waits for the server", () => {
    render(<LoginScreen busy error={null} onSubmit={vi.fn()} />);

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Sign in" }).disabled).toBe(true);
  });

  it("keeps the password hidden", () => {
    render(<LoginScreen busy={false} error={null} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText("Password").getAttribute("type")).toBe("password");
  });
});
