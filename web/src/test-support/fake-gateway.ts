import { vi, type Mock } from "vitest";
import type { Account, AccountGateway } from "../domain/account-gateway";

export const ANA: Account = { email: "ana@example.com", local: false };
export const LOCAL: Account = { email: "local@office.local", local: true };

type FakeGateway = {
  [Method in keyof AccountGateway]: Mock<AccountGateway[Method]>;
};

// An account service that answers whatever each test needs, and remembers how it was asked.
export function fakeGateway(overrides: Partial<AccountGateway> = {}): FakeGateway {
  return {
    me: vi.fn(() => Promise.resolve<Account | null>(null)),
    register: vi.fn(() => Promise.resolve(ANA)),
    login: vi.fn(() => Promise.resolve(ANA)),
    logout: vi.fn(() => Promise.resolve()),
    createConnectorToken: vi.fn(() => Promise.resolve("token-123")),
    ...overrides,
  } as FakeGateway;
}
