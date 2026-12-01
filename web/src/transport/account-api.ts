import { AccountError } from "../domain/account-error";
import type { Account, AccountGateway } from "../domain/account-gateway";

const UNREACHABLE = "Could not reach the server.";
const UNEXPECTED_ANSWER = "The server answered something unexpected.";
const NO_REASON = "The server could not do that.";

// The server speaks WebSocket and HTTP on the same address; only the scheme differs.
export function toHttpUrl(serverUrl: string): string {
  return serverUrl.replace(/^ws/, "http");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function refusal(response: Response): Promise<AccountError> {
  try {
    const body: unknown = await response.json();
    if (isRecord(body) && typeof body.detail === "string") {
      return new AccountError(body.detail, response.status);
    }
  } catch {
    // An answer that is not JSON has no reason in it, so the generic one is used.
  }
  return new AccountError(NO_REASON, response.status);
}

async function readBody(response: Response): Promise<Record<string, unknown>> {
  const body: unknown = await response.json();
  if (!isRecord(body)) throw new AccountError(UNEXPECTED_ANSWER, response.status);
  return body;
}

async function readText(response: Response, field: string): Promise<string> {
  const body: unknown = await response.json();
  const value = isRecord(body) ? body[field] : undefined;
  if (typeof value !== "string") throw new AccountError(UNEXPECTED_ANSWER, response.status);
  return value;
}

export class AccountApi implements AccountGateway {
  private readonly base: string;

  constructor(
    serverUrl: string,
    private readonly fetcher: typeof fetch = (...args) => fetch(...args),
  ) {
    this.base = toHttpUrl(serverUrl);
  }

  async me(): Promise<Account | null> {
    const response = await this.send("/api/me", { method: "GET" });
    if (response.status === 401) return null;
    return this.accountFrom(response);
  }

  register(email: string, password: string): Promise<Account> {
    return this.withCredentials("/api/register", email, password);
  }

  login(email: string, password: string): Promise<Account> {
    return this.withCredentials("/api/login", email, password);
  }

  async logout(): Promise<void> {
    await this.expectOk(await this.send("/api/logout", { method: "POST" }));
  }

  async createConnectorToken(): Promise<string> {
    const response = await this.send("/api/connector-token", { method: "POST" });
    await this.expectOk(response);
    return readText(response, "token");
  }

  private async withCredentials(path: string, email: string, password: string): Promise<Account> {
    const response = await this.send(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    return this.accountFrom(response);
  }

  private async accountFrom(response: Response): Promise<Account> {
    await this.expectOk(response);
    const body = await readBody(response);
    if (typeof body.email !== "string") throw new AccountError(UNEXPECTED_ANSWER, response.status);
    return { email: body.email, local: body.local === true };
  }

  private async expectOk(response: Response): Promise<void> {
    if (!response.ok) throw await refusal(response);
  }

  private async send(path: string, init: RequestInit): Promise<Response> {
    try {
      return await this.fetcher(`${this.base}${path}`, { ...init, credentials: "include" });
    } catch {
      throw new AccountError(UNREACHABLE, 0);
    }
  }
}
