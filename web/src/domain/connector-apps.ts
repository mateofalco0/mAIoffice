import type { AgentCreateRequested } from "../protocol/messages";

export type ConnectorApp = AgentCreateRequested["connectors"][number];

interface ConnectorAppChoice {
  readonly value: ConnectorApp;
  readonly label: string;
}

// Docs and Sheets are made through Google Drive, so the connector loads Drive for either.
export const CONNECTOR_APP_CHOICES: readonly ConnectorAppChoice[] = [
  { value: "gmail", label: "Gmail" },
  { value: "google-drive", label: "Google Drive" },
  { value: "google-docs", label: "Google Docs" },
  { value: "google-sheets", label: "Google Sheets" },
];

// The apps stay in the order they are offered, whatever order they were ticked in.
export function toggleApp(chosen: readonly ConnectorApp[], app: ConnectorApp): ConnectorApp[] {
  const wanted = chosen.includes(app) ? chosen.filter((other) => other !== app) : [...chosen, app];
  return CONNECTOR_APP_CHOICES.map((choice) => choice.value).filter((value) => wanted.includes(value));
}

export function describeApps(chosen: readonly ConnectorApp[]): string {
  if (chosen.length === 0) return "None";
  return CONNECTOR_APP_CHOICES.filter((choice) => chosen.includes(choice.value))
    .map((choice) => choice.label)
    .join(", ");
}
