from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_usage_reported import AgentUsageReported

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.thinking import Thinking
from office_connector.claude_events.tool_use import ToolUse
from office_connector.claude_events.turn_finished import TurnFinished
from office_connector.event_translator import EventTranslator

WORKING = AgentStatusChanged(agent_id="chelo", status=AgentStatus.WORKING)
IDLE = AgentStatusChanged(agent_id="chelo", status=AgentStatus.IDLE)


def test_starting_a_turn_marks_the_agent_as_working() -> None:
    assert EventTranslator("chelo").begin_turn() == [WORKING]


def test_starting_a_turn_twice_reports_working_only_once() -> None:
    translator = EventTranslator("chelo")
    translator.begin_turn()

    assert translator.begin_turn() == []


def test_thinking_or_using_a_tool_is_working() -> None:
    assert EventTranslator("chelo").translate(Thinking()) == [WORKING]
    assert EventTranslator("chelo").translate(ToolUse("Read")) == [WORKING]


def test_working_is_not_repeated_while_the_agent_keeps_working() -> None:
    translator = EventTranslator("chelo")
    translator.translate(Thinking())

    assert translator.translate(ToolUse("Read")) == []


def test_what_the_agent_says_becomes_a_reply() -> None:
    translator = EventTranslator("chelo")
    translator.begin_turn()

    assert translator.translate(AssistantText("hello")) == [
        AgentReplied(agent_id="chelo", text="hello")
    ]


def test_a_reply_from_an_idle_agent_also_marks_it_as_working() -> None:
    assert EventTranslator("chelo").translate(AssistantText("hello")) == [
        WORKING,
        AgentReplied(agent_id="chelo", text="hello"),
    ]


def test_finishing_the_turn_makes_the_agent_idle_once() -> None:
    translator = EventTranslator("chelo")
    translator.begin_turn()

    assert translator.translate(TurnFinished(is_error=False)) == [IDLE]
    assert translator.translate(TurnFinished(is_error=False)) == []


def test_a_failed_turn_with_no_reply_tells_the_user_something_went_wrong() -> None:
    translator = EventTranslator("chelo")
    translator.begin_turn()

    [reply, status] = translator.translate(TurnFinished(is_error=True))

    assert isinstance(reply, AgentReplied)
    assert reply.agent_id == "chelo"
    assert status == IDLE


def test_a_failed_turn_that_already_replied_adds_nothing_but_idle() -> None:
    translator = EventTranslator("chelo")
    translator.begin_turn()
    translator.translate(AssistantText("You've hit your limit"))

    assert translator.translate(TurnFinished(is_error=True)) == [IDLE]


def test_each_turn_starts_without_a_reply() -> None:
    translator = EventTranslator("chelo")
    translator.begin_turn()
    translator.translate(AssistantText("first"))
    translator.translate(TurnFinished(is_error=False))
    translator.begin_turn()

    [reply, _] = translator.translate(TurnFinished(is_error=True))

    assert isinstance(reply, AgentReplied)


def test_finishing_a_turn_reports_the_spend_after_going_idle() -> None:
    translator = EventTranslator("chelo")
    translator.begin_turn()

    assert translator.translate(TurnFinished(is_error=False, total_cost_usd=0.1)) == [
        IDLE,
        AgentUsageReported(agent_id="chelo", total_cost_usd=0.1, turns=1),
    ]


def test_the_turn_count_grows_with_each_finished_turn() -> None:
    translator = EventTranslator("chelo")
    translator.translate(TurnFinished(is_error=False, total_cost_usd=0.1))

    [usage] = translator.translate(TurnFinished(is_error=False, total_cost_usd=0.25))

    assert usage == AgentUsageReported(agent_id="chelo", total_cost_usd=0.25, turns=2)


def test_a_session_that_ends_while_working_goes_idle_and_tells_the_user() -> None:
    translator = EventTranslator("mailer")
    translator.begin_turn()

    [status, notice] = translator.end_session()

    assert status == AgentStatusChanged(agent_id="mailer", status=AgentStatus.IDLE)
    assert isinstance(notice, AgentReplied)
    assert notice.agent_id == "mailer"


def test_a_session_that_ends_while_idle_only_tells_the_user() -> None:
    [notice] = EventTranslator("mailer").end_session()

    assert isinstance(notice, AgentReplied)
