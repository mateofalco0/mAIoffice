import json

import pytest

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.parse_claude_line import parse_claude_line
from office_connector.claude_events.thinking import Thinking
from office_connector.claude_events.tool_use import ToolUse
from office_connector.claude_events.turn_finished import TurnFinished


def _assistant(*blocks: dict[str, object]) -> str:
    return json.dumps({"type": "assistant", "message": {"content": list(blocks)}})


def test_a_thinking_block_is_thinking() -> None:
    assert parse_claude_line(_assistant({"type": "thinking", "thinking": ""})) == [Thinking()]


def test_a_tool_call_names_the_tool() -> None:
    line = _assistant({"type": "tool_use", "name": "Read", "input": {}})

    assert parse_claude_line(line) == [ToolUse("Read")]


def test_a_text_block_is_what_the_agent_says() -> None:
    assert parse_claude_line(_assistant({"type": "text", "text": "banana"})) == [
        AssistantText("banana")
    ]


def test_several_blocks_come_out_in_order() -> None:
    line = _assistant(
        {"type": "thinking", "thinking": ""},
        {"type": "tool_use", "name": "Grep"},
        {"type": "text", "text": "found it"},
    )

    assert parse_claude_line(line) == [Thinking(), ToolUse("Grep"), AssistantText("found it")]


def test_blank_text_is_dropped() -> None:
    assert parse_claude_line(_assistant({"type": "text", "text": "  "})) == []


def test_a_successful_result_finishes_the_turn() -> None:
    line = json.dumps({"type": "result", "subtype": "success", "is_error": False})

    assert parse_claude_line(line) == [TurnFinished(is_error=False)]


def test_a_failed_result_finishes_the_turn_with_an_error() -> None:
    line = json.dumps({"type": "result", "subtype": "success", "is_error": True})

    assert parse_claude_line(line) == [TurnFinished(is_error=True)]


@pytest.mark.parametrize(
    "line",
    [
        json.dumps({"type": "system", "subtype": "init"}),
        json.dumps({"type": "user", "message": {"content": []}}),
        json.dumps({"type": "rate_limit_event"}),
        json.dumps({"type": "assistant"}),
        json.dumps({"type": "assistant", "message": {"content": "just text"}}),
        json.dumps({"type": "assistant", "message": {"content": ["oops"]}}),
        json.dumps({"type": "assistant", "message": "oops"}),
        _assistant({"type": "image"}),
        _assistant({"type": "tool_use"}),
        _assistant({"type": "text"}),
        json.dumps(["not", "an", "object"]),
        "42",
        "not json at all",
        "",
    ],
)
def test_everything_else_is_ignored(line: str) -> None:
    assert parse_claude_line(line) == []


def test_a_result_carries_what_the_session_has_cost_so_far() -> None:
    line = json.dumps({"type": "result", "is_error": False, "total_cost_usd": 0.114})

    assert parse_claude_line(line) == [TurnFinished(is_error=False, total_cost_usd=0.114)]


@pytest.mark.parametrize("cost", [None, "free", True])
def test_a_result_without_a_usable_cost_has_none(cost: object) -> None:
    line = json.dumps({"type": "result", "is_error": False, "total_cost_usd": cost})

    assert parse_claude_line(line) == [TurnFinished(is_error=False)]
