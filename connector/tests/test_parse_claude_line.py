import json

import pytest

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.context_measured import ContextMeasured
from office_connector.claude_events.parse_claude_line import parse_claude_line
from office_connector.claude_events.subagent_finished import SubagentFinished
from office_connector.claude_events.subagent_started import SubagentStarted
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


def test_a_delegation_names_the_agent_that_was_handed_the_work() -> None:
    line = json.dumps(
        {
            "type": "system",
            "subtype": "task_started",
            "tool_use_id": "t1",
            "subagent_type": "writer",
        }
    )

    assert parse_claude_line(line) == [SubagentStarted(tool_use_id="t1", agent_name="writer")]


def test_a_finished_delegation_is_tied_to_the_call_that_started_it() -> None:
    line = json.dumps(
        {
            "type": "system",
            "subtype": "task_notification",
            "tool_use_id": "t1",
            "status": "completed",
        }
    )

    assert parse_claude_line(line) == [SubagentFinished(tool_use_id="t1")]


@pytest.mark.parametrize(
    "event",
    [
        {"type": "system", "subtype": "task_started", "tool_use_id": "t1"},
        {"type": "system", "subtype": "task_started", "subagent_type": "writer"},
        {"type": "system", "subtype": "task_started", "tool_use_id": "t1", "subagent_type": ""},
        {"type": "system", "subtype": "task_notification", "status": "completed"},
        {"type": "system", "subtype": "task_updated", "tool_use_id": "t1"},
    ],
)
def test_a_task_without_what_is_needed_to_follow_it_is_ignored(event: dict[str, object]) -> None:
    assert parse_claude_line(json.dumps(event)) == []


def test_a_failed_result_carries_what_claude_says_went_wrong() -> None:
    line = json.dumps(
        {"type": "result", "is_error": True, "errors": ["No conversation found", "Try again"]}
    )

    assert parse_claude_line(line) == [
        TurnFinished(is_error=True, error_detail="No conversation found; Try again")
    ]


def test_a_failed_result_can_carry_its_explanation_as_text() -> None:
    line = json.dumps({"type": "result", "is_error": True, "result": "You've hit your limit"})

    assert parse_claude_line(line) == [
        TurnFinished(is_error=True, error_detail="You've hit your limit")
    ]


@pytest.mark.parametrize("extra", [{}, {"errors": []}, {"errors": [5]}, {"result": "  "}])
def test_a_failed_result_with_nothing_to_say_has_no_detail(extra: dict[str, object]) -> None:
    line = json.dumps({"type": "result", "is_error": True, **extra})

    assert parse_claude_line(line) == [TurnFinished(is_error=True)]


def test_a_result_that_worked_has_no_error_detail() -> None:
    line = json.dumps({"type": "result", "is_error": False, "result": "all good"})

    assert parse_claude_line(line) == [TurnFinished(is_error=False)]


def _assistant_with(usage: object, *blocks: dict[str, object], parent: str | None = None) -> str:
    return json.dumps(
        {
            "type": "assistant",
            "parent_tool_use_id": parent,
            "message": {"content": list(blocks), "usage": usage},
        }
    )


def test_the_context_is_everything_the_model_was_given_cached_or_not() -> None:
    usage = {
        "input_tokens": 2,
        "cache_creation_input_tokens": 591,
        "cache_read_input_tokens": 17465,
    }

    assert parse_claude_line(_assistant_with(usage)) == [ContextMeasured(tokens=18058)]


def test_the_context_comes_before_what_the_agent_does() -> None:
    usage = {"input_tokens": 10, "cache_read_input_tokens": 90}

    line = _assistant_with(usage, {"type": "text", "text": "hi"})

    assert parse_claude_line(line) == [ContextMeasured(tokens=100), AssistantText("hi")]


def test_what_a_helper_agent_was_given_is_not_the_context_of_the_main_conversation() -> None:
    usage = {"input_tokens": 2, "cache_read_input_tokens": 500}

    line = _assistant_with(usage, {"type": "text", "text": "hi"}, parent="toolu_1")

    assert parse_claude_line(line) == [AssistantText("hi")]


@pytest.mark.parametrize(
    "usage",
    [
        None,
        "lots",
        {},
        {"input_tokens": "2"},
        {"input_tokens": True},
        {"cache_read_input_tokens": 5},
    ],
)
def test_a_message_without_usable_usage_measures_nothing(usage: object) -> None:
    assert parse_claude_line(_assistant_with(usage)) == []


def test_the_size_of_the_window_comes_with_the_result() -> None:
    line = json.dumps(
        {
            "type": "result",
            "is_error": False,
            "modelUsage": {"claude-sonnet-5-5": {"contextWindow": 1000000}},
        }
    )

    assert parse_claude_line(line) == [TurnFinished(is_error=False, context_window=1000000)]


@pytest.mark.parametrize(
    "model_usage",
    [
        None,
        "x",
        {},
        {"m": "x"},
        {"m": {}},
        {"m": {"contextWindow": "big"}},
        {"m": {"contextWindow": True}},
    ],
)
def test_a_result_without_a_usable_window_has_none(model_usage: object) -> None:
    line = json.dumps({"type": "result", "is_error": False, "modelUsage": model_usage})

    assert parse_claude_line(line) == [TurnFinished(is_error=False)]
