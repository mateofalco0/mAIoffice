import { useState, type SyntheticEvent } from "react";

export type AuthMode = "login" | "register";

interface LoginScreenProps {
  readonly busy: boolean;
  readonly error: string | null;
  readonly onSubmit: (mode: AuthMode, email: string, password: string) => void;
}

export function LoginScreen({ busy, error, onSubmit }: LoginScreenProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    if (email.trim() === "" || password === "") return;
    onSubmit(mode, email.trim(), password);
  }

  return (
    <main className="login">
      <h1>Office</h1>
      <form aria-label="Account" onSubmit={submit}>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
        </label>
        {error !== null && <p role="alert">{error}</p>}
        <button type="submit" disabled={busy}>
          {mode === "login" ? "Sign in" : "Create account"}
        </button>
      </form>
      <button
        type="button"
        className="link"
        onClick={() => {
          setMode(mode === "login" ? "register" : "login");
        }}
      >
        {mode === "login" ? "I need an account" : "I already have an account"}
      </button>
    </main>
  );
}
