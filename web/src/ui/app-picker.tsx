import { CONNECTOR_APP_CHOICES, describeApps, toggleApp, type ConnectorApp } from "../domain/connector-apps";

interface AppPickerProps {
  readonly chosen: readonly ConnectorApp[];
  readonly onChange: (chosen: ConnectorApp[]) => void;
}

// A drop-down of boxes to tick, so an agent can be given several connected apps.
export function AppPicker({ chosen, onChange }: AppPickerProps) {
  return (
    <details className="app-picker">
      <summary>{`Connected apps: ${describeApps(chosen)}`}</summary>
      <fieldset>
        {CONNECTOR_APP_CHOICES.map((choice) => (
          <label key={choice.value}>
            <input
              type="checkbox"
              checked={chosen.includes(choice.value)}
              onChange={() => {
                onChange(toggleApp(chosen, choice.value));
              }}
            />
            {choice.label}
          </label>
        ))}
        <small>
          Each app costs context in every session, so pick only what the agent needs. Docs and Sheets
          are made through Google Drive. Gmail reads your mail and writes drafts, but it never sends or
          deletes anything.
        </small>
      </fieldset>
    </details>
  );
}
