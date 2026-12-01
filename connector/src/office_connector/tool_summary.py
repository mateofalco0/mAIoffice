import json
from collections.abc import Mapping

MAX_SUMMARY_CHARS = 300
ELLIPSIS = "…"


def summarize_tool_call(tool_input: Mapping[str, object]) -> str:
    """What the user is asked to approve, in words short enough to read at a glance."""
    command = tool_input.get("command")
    path = tool_input.get("file_path")
    if isinstance(command, str) and command.strip():
        text = command
    elif isinstance(path, str) and path.strip():
        text = path
    else:
        text = json.dumps(tool_input, sort_keys=True, default=str)
    if len(text) <= MAX_SUMMARY_CHARS:
        return text
    return text[: MAX_SUMMARY_CHARS - len(ELLIPSIS)] + ELLIPSIS
