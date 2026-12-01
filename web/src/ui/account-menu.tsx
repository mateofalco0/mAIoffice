import { useState } from "react";
import { AccountError } from "../domain/account-error";

interface AccountMenuProps {
  readonly email: string;
  readonly serverUrl: string;
  readonly onSignOut: () => void;
  readonly createConnectorToken: () => Promise<string>;
}

export function AccountMenu({ email, serverUrl, onSignOut, createConnectorToken }: AccountMenuProps) {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function makeToken(): Promise<void> {
    setError(null);
    try {
      setToken(await createConnectorToken());
    } catch (failure) {
      setError(failure instanceof AccountError ? failure.message : "Could not make a token. Try again.");
    }
  }

  return (
    <div className="account">
      <span>{email}</span>
      <button
        type="button"
        onClick={() => {
          void makeToken();
        }}
      >
        Connector token
      </button>
      <button type="button" onClick={onSignOut}>
        Sign out
      </button>
      {token !== null && (
        <div className="token">
          <p>This is the only time you will see this token. Run the connector with:</p>
          <code>{`OFFICE_CONNECTOR_TOKEN=${token} uv run python -m office_connector --server ${serverUrl}`}</code>
        </div>
      )}
      {error !== null && <p role="alert">{error}</p>}
    </div>
  );
}
