import json

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.claude_event import ClaudeEvent
from office_connector.claude_events.thinking import Thinking
from office_connector.claude_events.tool_use import ToolUse
from office_connector.claude_events.turn_finished import TurnFinished


def parse_claude_line(line: str) -> list[ClaudeEvent]:
    # Anything this connector has no use for (init, tool results, rate limits) is skipped.
    try:
        parsed = json.loads(line)
    except json.JSONDecodeError:
        return []
    if not isinstance(parsed, dict):
        return []
    kind = parsed.get("type")
    if kind == "result":
        return [
            TurnFinished(
                is_error=parsed.get("is_error") is True,
                total_cost_usd=_cost(parsed.get("total_cost_usd")),
            )
        ]
    if kind == "assistant":
        return _assistant_events(parsed)
    return []


def _cost(value: object) -> float | None:
    # A bool is an int in Python, but true is not a price.
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return float(value)


def _assistant_events(event: dict[str, object]) -> list[ClaudeEvent]:
    message = event.get("message")
    if not isinstance(message, dict):
        return []
    content = message.get("content")
    if not isinstance(content, list):
        return []
    events = (_block_event(block) for block in content)
    return [event for event in events if event is not None]


def _block_event(block: object) -> ClaudeEvent | None:
    if not isinstance(block, dict):
        return None
    kind = block.get("type")
    if kind == "thinking":
        return Thinking()
    if kind == "tool_use":
        name = block.get("name")
        return ToolUse(name) if isinstance(name, str) else None
    if kind == "text":
        text = block.get("text")
        return AssistantText(text) if isinstance(text, str) and text.strip() else None
    return None
