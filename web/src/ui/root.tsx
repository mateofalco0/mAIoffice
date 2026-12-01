import { useEffect, useState } from "react";
import { AccountError } from "../domain/account-error";
import type { Account, AccountGateway } from "../domain/account-gateway";
import type { SocketFactory } from "../transport/web-socket-like";
import { AccountMenu } from "./account-menu";
import { App } from "./app";
import { LoginScreen, type AuthMode } from "./login-screen";

type Session =
  | { readonly kind: "checking" }
  | { readonly kind: "signed-out"; readonly error: string | null }
  | { readonly kind: "signed-in"; readonly account: Account };

interface RootProps {
  readonly serverUrl: string;
  readonly gateway: AccountGateway;
  readonly socketFactory?: SocketFactory;
}

const SESSION_ENDED = "Your session ended. Sign in again.";
const UNEXPECTED = "Something went wrong. Try again.";

// Only what the server chose to tell the user is shown; anything else stays out of the page.
function messageOf(error: unknown): string {
  return error instanceof AccountError ? error.message : UNEXPECTED;
}

export function Root({ serverUrl, gateway, socketFactory }: RootProps) {
  const [session, setSession] = useState<Session>({ kind: "checking" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check(): Promise<void> {
      try {
        const account = await gateway.me();
        if (!cancelled) setSession(account === null ? signedOut(null) : { kind: "signed-in", account });
      } catch (error) {
        if (!cancelled) setSession(signedOut(messageOf(error)));
      }
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, [gateway]);

  async function submit(mode: AuthMode, email: string, password: string): Promise<void> {
    setBusy(true);
    try {
      const account = mode === "login" ? await gateway.login(email, password) : await gateway.register(email, password);
      setSession({ kind: "signed-in", account });
    } catch (error) {
      setSession(signedOut(messageOf(error)));
    } finally {
      setBusy(false);
    }
  }

  async function signOut(): Promise<void> {
    try {
      await gateway.logout();
    } catch (error) {
      setSession(signedOut(messageOf(error)));
      return;
    }
    setSession(signedOut(null));
  }

  if (session.kind === "checking") return <p className="checking">Checking your session…</p>;
  if (session.kind === "signed-out") {
    return (
      <LoginScreen
        busy={busy}
        error={session.error}
        onSubmit={(mode, email, password) => {
          void submit(mode, email, password);
        }}
      />
    );
  }
  return (
    <App
      serverUrl={serverUrl}
      socketFactory={socketFactory}
      onUnauthorized={() => {
        setSession(signedOut(SESSION_ENDED));
      }}
      account={
        // On your own computer there is no account to manage, so there is no menu.
        session.account.local ? null : (
          <AccountMenu
            email={session.account.email}
            serverUrl={serverUrl}
            onSignOut={() => {
              void signOut();
            }}
            createConnectorToken={() => gateway.createConnectorToken()}
          />
        )
      }
    />
  );
}

function signedOut(error: string | null): Session {
  return { kind: "signed-out", error };
}
