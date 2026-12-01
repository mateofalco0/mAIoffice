import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AccountError } from "../domain/account-error";
import { ANA, LOCAL, fakeGateway } from "../test-support/fake-gateway";
import { FakeSocket } from "../test-support/fake-socket";
import { Root } from "./root";

afterEach(cleanup);

function mount(gateway = fakeGateway()): { sockets: FakeSocket[]; gateway: ReturnType<typeof fakeGateway> } {
  const sockets: FakeSocket[] = [];
  render(
    <Root
      serverUrl="ws://server"
      gateway={gateway}
      socketFactory={(url) => {
        const socket = new FakeSocket(url);
        sockets.push(socket);
        return socket;
      }}
    />,
  );
  return { sockets, gateway };
}

async function signIn(): Promise<void> {
  fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "ana@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "a good password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("Root", () => {
  it("waits to hear if there is a session before showing anything else", () => {
    mount();

    expect(screen.getByText(/checking your session/i)).toBeTruthy();
  });

  it("asks for sign in when there is no session", async () => {
    mount();

    expect(await screen.findByRole("button", { name: "Sign in" })).toBeTruthy();
  });

  it("goes straight to the office when a session already exists", async () => {
    const { sockets } = mount(fakeGateway({ me: () => Promise.resolve(ANA) }));

    expect(await screen.findByRole("button", { name: "chelo" })).toBeTruthy();
    expect(sockets).toHaveLength(1);
    expect(screen.getByText("ana@example.com")).toBeTruthy();
  });

  it("shows the office after signing in", async () => {
    const { gateway } = mount();

    await signIn();

    expect(await screen.findByRole("button", { name: "chelo" })).toBeTruthy();
    expect(gateway.login).toHaveBeenCalledWith("ana@example.com", "a good password");
  });

  it("creates the account when asked to", async () => {
    const { gateway } = mount();
    fireEvent.click(await screen.findByRole("button", { name: "I need an account" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ana@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "a good password" } });

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("button", { name: "chelo" })).toBeTruthy();
    expect(gateway.register).toHaveBeenCalledWith("ana@example.com", "a good password");
  });

  it("shows why signing in failed and lets the user try again", async () => {
    mount(
      fakeGateway({ login: () => Promise.reject(new AccountError("The email or the password is wrong.", 401)) }),
    );

    await signIn();

    expect((await screen.findByRole("alert")).textContent).toBe("The email or the password is wrong.");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
  });

  it("says so when the server cannot be reached to check the session", async () => {
    mount(fakeGateway({ me: () => Promise.reject(new AccountError("Could not reach the server.", 0)) }));

    expect((await screen.findByRole("alert")).textContent).toBe("Could not reach the server.");
  });

  it("explains an unexpected failure without leaking details", async () => {
    mount(fakeGateway({ login: () => Promise.reject(new Error("stack trace here")) }));

    await signIn();

    expect((await screen.findByRole("alert")).textContent).toMatch(/something went wrong/i);
  });

  it("goes back to the sign in screen after signing out", async () => {
    const { gateway } = mount(fakeGateway({ me: () => Promise.resolve(ANA) }));
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(gateway.logout).toHaveBeenCalledOnce();
  });

  it("goes back to the sign in screen when the server ends the session", async () => {
    const { sockets } = mount(fakeGateway({ me: () => Promise.resolve(ANA) }));
    await screen.findByRole("button", { name: "chelo" });

    act(() => {
      sockets[0]?.drop(4401);
    });

    expect(await screen.findByRole("button", { name: "Sign in" })).toBeTruthy();
  });

  it("makes connector tokens through the account service", async () => {
    const { gateway } = mount(fakeGateway({ me: () => Promise.resolve(ANA) }));

    fireEvent.click(await screen.findByRole("button", { name: "Connector token" }));

    expect(await screen.findByText(/token-123/)).toBeTruthy();
    expect(gateway.createConnectorToken).toHaveBeenCalledOnce();
  });

  it("says so when signing out could not reach the server", async () => {
    mount(
      fakeGateway({
        me: () => Promise.resolve(ANA),
        logout: () => Promise.reject(new AccountError("Could not reach the server.", 0)),
      }),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Could not reach the server.");
  });

  it("ignores a session check that comes back after the page is gone", async () => {
    let answer: (account: typeof ANA | null) => void = () => undefined;
    const pending = new Promise<typeof ANA | null>((resolve) => {
      answer = resolve;
    });
    mount(fakeGateway({ me: () => pending }));
    cleanup();

    answer(ANA);
    await pending;

    expect(screen.queryByRole("button", { name: "chelo" })).toBeNull();
  });

  it("ignores a failed session check that comes back after the page is gone", async () => {
    let fail: (error: Error) => void = () => undefined;
    const pending = new Promise<null>((_resolve, reject) => {
      fail = reject;
    });
    mount(fakeGateway({ me: () => pending }));
    cleanup();

    fail(new Error("late"));
    await pending.catch(() => undefined);

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows no account menu when the office runs on this computer for one person", async () => {
    mount(fakeGateway({ me: () => Promise.resolve(LOCAL) }));

    expect(await screen.findByRole("button", { name: "chelo" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Connector token" })).toBeNull();
  });

  it("still shows the account menu to a person who signed up", async () => {
    mount(fakeGateway({ me: () => Promise.resolve(ANA) }));

    expect(await screen.findByRole("button", { name: "Sign out" })).toBeTruthy();
  });
});
