from typing import Literal, get_args

# The connected apps an agent can be given. Docs and Sheets are made through Google Drive, which
# is the connector that holds them, so choosing either one loads Drive.
ConnectorApp = Literal["gmail", "google-drive", "google-docs", "google-sheets"]
CONNECTOR_APPS: tuple[ConnectorApp, ...] = get_args(ConnectorApp)
