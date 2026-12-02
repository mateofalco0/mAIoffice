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
GMAIL_SERVER = "Gmail"

# Every tool the Gmail connector has, as Claude Code lists them. A tool that is in neither list
# below is one Office has not seen, and an agent is never given it.
GMAIL_ALL_TOOLS: tuple[str, ...] = (
    "apply_sensitive_message_label",
    "apply_sensitive_thread_label",
    "create_draft",
    "create_label",
    "delete_draft",
    "delete_label",
    "download_gmail_attachment",
    "forward",
    "get_draft",
    "get_message",
    "get_thread",
    "label_message",
    "label_thread",
    "list_drafts",
    "list_labels",
    "mark_message_spam",
    "mark_thread_spam",
    "reply",
    "search_threads",
    "send_message",
    "trash_message",
    "trash_thread",
    "unlabel_message",
    "unlabel_thread",
    "unmark_message_spam",
    "unmark_thread_spam",
    "untrash_message",
    "untrash_thread",
    "update_draft",
    "update_label",
    "update_message_labels",
)

# What an agent with Gmail can do: read the mail and write drafts. Nothing that sends, replies,
# forwards, deletes, moves to spam or changes labels, so the worst an agent can do to the mailbox
# is leave a draft nobody asked for.
GMAIL_SAFE_TOOLS: tuple[str, ...] = (
    "create_draft",
    "get_draft",
    "get_message",
    "get_thread",
    "list_drafts",
    "list_labels",
    "search_threads",
    "update_draft",
)


# The ones of those that only look. Reading a mailbox takes one call for every message, so asking
# each time buries the person in questions. Writing a draft is still asked: it is what an agent
# could use to carry something out of the mail it read.
GMAIL_READ_TOOLS: tuple[str, ...] = (
    "get_draft",
    "get_message",
    "get_thread",
    "list_drafts",
    "list_labels",
    "search_threads",
)


def _gmail_tool(name: str) -> str:
    return f"{TOOL_PREFIX}{GMAIL_SERVER}__{name}"


def tool_patterns_for(apps: Sequence[str]) -> list[str]:
    """What an agent's own list of tools must name, because that list is closed: anything it does
    not name, including every connected app's tools, is out of the agent's reach."""
    servers = dict.fromkeys(SERVER_OF_APP[app] for app in apps)
    patterns: list[str] = []
    for server in servers:
        if server == GMAIL_SERVER:
            patterns += [_gmail_tool(tool) for tool in GMAIL_SAFE_TOOLS]
        else:
            patterns.append(f"{TOOL_PREFIX}{server}__*")
    return patterns


def allowed_connector_tools(apps: Sequence[str]) -> list[str]:
    """The tools of the given apps that are used without asking the person."""
    if GMAIL_SERVER not in {SERVER_OF_APP[app] for app in apps}:
        return []
    return [_gmail_tool(tool) for tool in GMAIL_READ_TOOLS]


def denied_connector_tools(apps: Sequence[str]) -> list[str]:
    """The tools of every known connector that the given apps do not need, and, for Gmail, every
    tool beyond reading and drafting, which is denied even when the agent's own list would allow
    it."""
    kept = {SERVER_OF_APP[app] for app in apps}
    denied = [f"{TOOL_PREFIX}{server}__*" for server in KNOWN_SERVERS if server not in kept]
    if GMAIL_SERVER in kept:
        denied += [_gmail_tool(tool) for tool in GMAIL_ALL_TOOLS if tool not in GMAIL_SAFE_TOOLS]
    return denied
