import json

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.claude_event import ClaudeEvent
from office_connector.claude_events.context_measured import ContextMeasured
from office_connector.claude_events.subagent_finished import SubagentFinished
from office_connector.claude_events.subagent_started import SubagentStarted
from office_connector.claude_events.thinking import Thinking
from office_connector.claude_events.tool_use import ToolUse
from office_connector.claude_events.turn_finished import TurnFinished

CACHED_TOKEN_KEYS = ("cache_creation_input_tokens", "cache_read_input_tokens")


def parse_claude_line(line: str) -> list[ClaudeEvent]:
    # Anything this connector has no use for (init, tool results, rate limits) is skipped.
    try:
        parsed = json.loads(line)
    except json.JSONDecodeError:
        return []
    if not isinstance(parsed, dict):
        return []
    kind = parsed.get("type")
    if kind == "system":
        return _system_events(parsed)
    if kind == "result":
        return [
            TurnFinished(
                is_error=parsed.get("is_error") is True,
                total_cost_usd=_cost(parsed.get("total_cost_usd")),
                error_detail=_error_detail(parsed) if parsed.get("is_error") is True else None,
                context_window=_context_window(parsed.get("modelUsage")),
            )
        ]
    if kind == "assistant":
        return _assistant_events(parsed)
    return []


def _count(value: object) -> int | None:
    # A bool is an int in Python, but true is not a number of tokens.
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def _context_window(model_usage: object) -> int | None:
    # The first model listed is the one the conversation runs on.
    if not isinstance(model_usage, dict) or not model_usage:
        return None
    first = next(iter(model_usage.values()))
    return _count(first.get("contextWindow")) if isinstance(first, dict) else None


def _context_tokens(event: dict[str, object], message: dict[str, object]) -> ContextMeasured | None:
    # What a helper agent was given is its own context, not the conversation's.
    if event.get("parent_tool_use_id") is not None:
        return None
    usage = message.get("usage")
    if not isinstance(usage, dict):
        return None
    given = _count(usage.get("input_tokens"))
    if given is None:
        return None
    cached = (_count(usage.get(key)) or 0 for key in CACHED_TOKEN_KEYS)
    return ContextMeasured(tokens=given + sum(cached))


def _error_detail(result: dict[str, object]) -> str | None:
    errors = result.get("errors")
    if isinstance(errors, list):
        texts = [error for error in errors if isinstance(error, str) and error.strip()]
        if texts:
            return "; ".join(texts)
    explanation = result.get("result")
    if isinstance(explanation, str) and explanation.strip():
        return explanation
    return None


def _system_events(event: dict[str, object]) -> list[ClaudeEvent]:
    # Only the tasks that hand work to an agent matter: they are what makes a character move.
    tool_use_id = event.get("tool_use_id")
    if not isinstance(tool_use_id, str) or not tool_use_id:
        return []
    subtype = event.get("subtype")
    if subtype == "task_started":
        agent_name = event.get("subagent_type")
        return (
            [SubagentStarted(tool_use_id, agent_name)]
            if isinstance(agent_name, str) and agent_name
            else []
        )
    if subtype == "task_notification":
        return [SubagentFinished(tool_use_id)]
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
    measured = _context_tokens(event, message)
    return [*([measured] if measured else []), *(e for e in events if e is not None)]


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
