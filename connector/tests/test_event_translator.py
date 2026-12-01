from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_usage_reported import AgentUsageReported

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.context_measured import ContextMeasured
from office_connector.claude_events.subagent_finished import SubagentFinished
from office_connector.claude_events.subagent_started import SubagentStarted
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


def test_waiting_for_the_user_is_reported_once() -> None:
    translator = EventTranslator("mailer")
    translator.begin_turn()

    assert translator.wait_for_user() == [
        AgentStatusChanged(agent_id="mailer", status=AgentStatus.WAITING_FOR_INPUT)
    ]
    assert translator.wait_for_user() == []


def test_resuming_after_an_answer_goes_back_to_working() -> None:
    translator = EventTranslator("mailer")
    translator.begin_turn()
    translator.wait_for_user()

    assert translator.resume() == [
        AgentStatusChanged(agent_id="mailer", status=AgentStatus.WORKING)
    ]


def _status(agent_id: str, status: AgentStatus) -> AgentStatusChanged:
    return AgentStatusChanged(agent_id=agent_id, status=status)


def test_handing_work_to_an_agent_makes_it_work_alongside_the_orchestrator() -> None:
    translator = EventTranslator("chelo")

    assert translator.translate(SubagentStarted("t1", "writer")) == [
        _status("chelo", AgentStatus.WORKING),
        _status("writer", AgentStatus.WORKING),
    ]


def test_the_agent_goes_idle_when_its_work_comes_back() -> None:
    translator = EventTranslator("chelo")
    translator.translate(SubagentStarted("t1", "writer"))

    assert translator.translate(SubagentFinished("t1")) == [_status("writer", AgentStatus.IDLE)]


def test_the_end_of_a_task_nobody_started_is_ignored() -> None:
    assert EventTranslator("chelo").translate(SubagentFinished("unknown")) == []


def test_the_single_agent_doing_the_work_is_the_one_who_is_blamed_for_a_request() -> None:
    translator = EventTranslator("chelo")
    assert translator.active_delegate() is None

    translator.translate(SubagentStarted("t1", "writer"))

    assert translator.active_delegate() == "writer"


def test_with_two_agents_working_nobody_in_particular_is_blamed() -> None:
    translator = EventTranslator("chelo")
    translator.translate(SubagentStarted("t1", "writer"))
    translator.translate(SubagentStarted("t2", "mailer"))

    assert translator.active_delegate() is None


def test_waiting_for_the_user_also_marks_the_agent_that_is_asking() -> None:
    translator = EventTranslator("chelo")
    translator.translate(SubagentStarted("t1", "writer"))

    assert translator.wait_for_user() == [
        _status("chelo", AgentStatus.WAITING_FOR_INPUT),
        _status("writer", AgentStatus.WAITING_FOR_INPUT),
    ]
    assert translator.resume() == [
        _status("chelo", AgentStatus.WORKING),
        _status("writer", AgentStatus.WORKING),
    ]


def test_a_session_that_ends_leaves_no_agent_working() -> None:
    translator = EventTranslator("chelo")
    translator.translate(SubagentStarted("t1", "writer"))

    messages = translator.end_session()

    assert _status("writer", AgentStatus.IDLE) in messages
    assert translator.active_delegate() is None


def test_a_silent_failure_says_what_claude_reported() -> None:
    translator = EventTranslator("mailer")
    translator.begin_turn()

    [reply, _] = translator.translate(
        TurnFinished(is_error=True, error_detail="No conversation found with session ID: x")
    )

    assert isinstance(reply, AgentReplied)
    assert reply.text == "Claude Code reported an error: No conversation found with session ID: x"


def test_a_snapshot_says_what_every_agent_in_the_session_is_doing() -> None:
    translator = EventTranslator("chelo")
    translator.translate(SubagentStarted("t1", "writer"))

    snapshot = translator.snapshot()

    assert sorted(snapshot, key=lambda m: m.agent_id) == [
        _status("chelo", AgentStatus.WORKING),
        _status("writer", AgentStatus.WORKING),
    ]


def test_a_snapshot_of_a_session_where_nothing_happened_is_empty() -> None:
    assert EventTranslator("chelo").snapshot() == []


def test_measuring_the_context_says_nothing_by_itself() -> None:
    assert EventTranslator("chelo").translate(ContextMeasured(tokens=30000)) == []


def test_chelo_reports_how_full_its_context_is_because_its_conversation_goes_on() -> None:
    translator = EventTranslator("chelo")
    translator.begin_turn()
    translator.translate(ContextMeasured(tokens=30000))

    [_, usage] = translator.translate(
        TurnFinished(is_error=False, total_cost_usd=0.1, context_window=1000000)
    )

    assert isinstance(usage, AgentUsageReported)
    assert (usage.context_tokens, usage.context_window) == (30000, 1000000)


def test_the_usage_report_keeps_the_last_window_it_was_told_when_a_result_has_none() -> None:
    translator = EventTranslator("chelo")
    translator.translate(TurnFinished(is_error=False, total_cost_usd=0.1, context_window=200000))

    [usage] = translator.translate(TurnFinished(is_error=False, total_cost_usd=0.2))

    assert isinstance(usage, AgentUsageReported)
    assert usage.context_window == 200000


def test_an_agent_reports_an_empty_context_because_each_task_starts_from_nothing() -> None:
    translator = EventTranslator("lead")
    translator.translate(ContextMeasured(tokens=30000))

    [usage] = translator.translate(
        TurnFinished(is_error=False, total_cost_usd=0.1, context_window=1000000)
    )

    assert isinstance(usage, AgentUsageReported)
    assert (usage.context_tokens, usage.context_window) == (0, 1000000)


def test_ending_a_session_quietly_only_sets_everyone_idle() -> None:
    translator = EventTranslator("lead")
    translator.begin_turn()

    assert translator.end_session(announce=False) == [
        AgentStatusChanged(agent_id="lead", status=AgentStatus.IDLE)
    ]
