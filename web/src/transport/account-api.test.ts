import { describe, expect, it, vi } from "vitest";
import { AccountError } from "../domain/account-error";
import { AccountApi, toHttpUrl } from "./account-api";

function reply(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function api(answer: Response | Error): { api: AccountApi; fetcher: ReturnType<typeof vi.fn> } {
  const fetcher = vi.fn(() => (answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)));
  return { api: new AccountApi("ws://server:8000", fetcher), fetcher };
}

describe("toHttpUrl", () => {
  it.each([
    ["ws://localhost:8000", "http://localhost:8000"],
    ["wss://office.example.com", "https://office.example.com"],
  ])("turns %s into %s", (from, to) => {
    expect(toHttpUrl(from)).toBe(to);
  });
});

describe("AccountApi", () => {
  it("asks who is signed in, with the cookie", async () => {
    const { api: accounts, fetcher } = api(reply(200, { email: "ana@example.com" }));

    expect(await accounts.me()).toEqual({ email: "ana@example.com", local: false });
    expect(fetcher).toHaveBeenCalledWith("http://server:8000/api/me", expect.objectContaining({ credentials: "include" }));
  });

  it("answers nobody when there is no session", async () => {
    expect(await api(reply(401, { detail: "You are not signed in." })).api.me()).toBeNull();
  });

  it.each(["register", "login"] as const)("sends the credentials to %s as JSON", async (action) => {
    const { api: accounts, fetcher } = api(reply(200, { email: "ana@example.com" }));

    expect(await accounts[action]("ana@example.com", "a good password")).toEqual({ email: "ana@example.com", local: false });

    const [url, options] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`http://server:8000/api/${action}`);
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body as string)).toEqual({ email: "ana@example.com", password: "a good password" });
    expect(options.credentials).toBe("include");
  });

  it("passes on the reason the server gives when it refuses", async () => {
    const { api: accounts } = api(reply(409, { detail: "That email is already registered." }));

    await expect(accounts.register("ana@example.com", "a good password")).rejects.toMatchObject({
      message: "That email is already registered.",
      status: 409,
    });
  });

  it("has something to say even when the server gives no reason", async () => {
    const { api: accounts } = api(new Response("<html>oops</html>", { status: 500 }));

    await expect(accounts.login("a@b.co", "x")).rejects.toBeInstanceOf(AccountError);
    await expect(accounts.login("a@b.co", "x")).rejects.toMatchObject({ status: 500 });
  });

  it("says when the server cannot be reached", async () => {
    const { api: accounts } = api(new TypeError("Failed to fetch"));

    await expect(accounts.me()).rejects.toMatchObject({ message: "Could not reach the server.", status: 0 });
  });

  it("signs out", async () => {
    const { api: accounts, fetcher } = api(reply(204));

    await accounts.logout();

    expect(fetcher).toHaveBeenCalledWith("http://server:8000/api/logout", expect.objectContaining({ method: "POST" }));
  });

  it("makes a connector token", async () => {
    expect(await api(reply(201, { token: "abc123" })).api.createConnectorToken()).toBe("abc123");
  });

  it("is refused a connector token when the session is over", async () => {
    const { api: accounts } = api(reply(401, { detail: "You are not signed in." }));

    await expect(accounts.createConnectorToken()).rejects.toMatchObject({ status: 401 });
  });

  it("does not trust an answer that is not what it expected", async () => {
    await expect(api(reply(200, { nonsense: true })).api.me()).rejects.toMatchObject({ status: 200 });
    await expect(api(reply(201, { token: 5 })).api.createConnectorToken()).rejects.toBeInstanceOf(AccountError);
    await expect(api(reply(200, "just text")).api.me()).rejects.toBeInstanceOf(AccountError);
  });

  it("does not show a reason that is not plain text, such as a list of validation problems", async () => {
    const { api: accounts } = api(reply(422, { detail: [{ msg: "field required" }] }));

    await expect(accounts.login("a@b.co", "x")).rejects.toMatchObject({
      message: "The server could not do that.",
      status: 422,
    });
  });

  it("uses the browser's own fetch when none is given", async () => {
    const browserFetch = vi.fn(() => Promise.resolve(reply(200, { email: "ana@example.com" })));
    vi.stubGlobal("fetch", browserFetch);
    try {
      expect(await new AccountApi("ws://server").me()).toEqual({ email: "ana@example.com", local: false });
      expect(browserFetch).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    [{ email: "local@office.local", local: true }, true],
    [{ email: "ana@example.com", local: false }, false],
    [{ email: "ana@example.com" }, false],
  ])("reads whether the office is local from %j", async (body, local) => {
    expect((await api(reply(200, body)).api.me())?.local).toBe(local);
  });

  it("does not trust a connector token answer that is not an object", async () => {
    await expect(api(reply(201, "just text")).api.createConnectorToken()).rejects.toBeInstanceOf(AccountError);
  });
});
