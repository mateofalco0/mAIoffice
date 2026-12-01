from collections.abc import Sequence

# Docs and Sheets are made through Google Drive, so choosing either one loads the Drive connector.
SERVER_OF_APP: dict[str, str] = {
    "gmail": "Gmail",
    "google-drive": "Google_Drive",
    "google-docs": "Google_Drive",
    "google-sheets": "Google_Drive",
}

# Every connector Office has seen on an account, named as the tool prefix Claude Code gives it.
# One that is not listed here cannot be left out, so it stays available to an agent that has apps.
KNOWN_SERVERS: tuple[str, ...] = (
    "Gmail",
    "Google_Drive",
    "Google_Calendar",
    "Claude_Docs",
    "Slack",
    "Notion",
    "ClickUp",
)


TOOL_PREFIX = "mcp__claude_ai_"


def tool_patterns_for(apps: Sequence[str]) -> list[str]:
    """What an agent's own list of tools must name, because that list is closed: anything it does
    not name, including every connected app's tools, is out of the agent's reach."""
    servers = dict.fromkeys(SERVER_OF_APP[app] for app in apps)
    return [f"{TOOL_PREFIX}{server}__*" for server in servers]


def denied_connector_tools(apps: Sequence[str]) -> list[str]:
    """The tools of every known connector that the given apps do not need."""
    kept = {SERVER_OF_APP[app] for app in apps}
    return [f"{TOOL_PREFIX}{server}__*" for server in KNOWN_SERVERS if server not in kept]
