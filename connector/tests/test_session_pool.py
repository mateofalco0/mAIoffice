import asyncio
from collections.abc import Awaitable

from fake_claude_runner import FakeClaudeRunner
from fake_runner_factory import FakeRunnerFactory
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_usage_reported import AgentUsageReported

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.claude_event import ClaudeEvent
from office_connector.claude_events.subagent_started import SubagentStarted
from office_connector.claude_events.thinking import Thinking
from office_connector.claude_events.turn_finished import TurnFinished
from office_connector.outgoing_message import OutgoingMessage
from office_connector.session_pool import SessionPool

TIMEOUT_SECONDS = 5


def _run[T](scenario: Awaitable[T]) -> T:
    return asyncio.run(asyncio.wait_for(scenario, TIMEOUT_SECONDS))


async def _take(pool: SessionPool, count: int) -> list[OutgoingMessage]:
    taken: list[OutgoingMessage] = []
    async for message in pool.outgoing():
        taken.append(message)
        if len(taken) == count:
            break
    return taken


def _working(agent_id: str) -> AgentStatusChanged:
    return AgentStatusChanged(agent_id=agent_id, status=AgentStatus.WORKING)


def test_the_first_message_opens_a_session_for_that_agent() -> None:
    factory = FakeRunnerFactory()

    async def scenario() -> list[OutgoingMessage]:
        pool = SessionPool(factory)
        try:
            return await pool.send("mailer", "hello")
        finally:
            await pool.close()

    assert _run(scenario()) == [_working("mailer")]
    assert factory.started == ["mailer"]
    assert factory.runners[0].sent == ["hello"]


def test_later_messages_reuse_the_same_session() -> None:
    factory = FakeRunnerFactory()

    async def scenario() -> None:
        pool = SessionPool(factory)
        try:
            await pool.send("mailer", "one")
            await pool.send("mailer", "two")
        finally:
            await pool.close()

    _run(scenario())

    assert factory.started == ["mailer"]
    assert factory.runners[0].sent == ["one", "two"]


def test_each_agent_has_its_own_session() -> None:
    factory = FakeRunnerFactory()

    async def scenario() -> None:
        pool = SessionPool(factory)
        try:
            await pool.send("chelo", "hi")
            await pool.send("mailer", "hi")
        finally:
            await pool.close()

    _run(scenario())

    assert factory.started == ["chelo", "mailer"]


def test_what_an_agent_does_comes_out_tagged_with_that_agent() -> None:
    script: list[ClaudeEvent] = [
        Thinking(),
        AssistantText("done"),
        TurnFinished(is_error=False, total_cost_usd=0.1),
    ]
    factory = FakeRunnerFactory({"mailer": script})

    async def scenario() -> list[OutgoingMessage]:
        pool = SessionPool(factory)
        try:
            await pool.send("mailer", "go")
            return await _take(pool, 3)
        finally:
            await pool.close()

    assert _run(scenario()) == [
        AgentReplied(agent_id="mailer", text="done"),
        AgentStatusChanged(agent_id="mailer", status=AgentStatus.IDLE),
        AgentUsageReported(agent_id="mailer", total_cost_usd=0.1, turns=1),
    ]


def test_when_a_session_ends_the_agent_goes_idle_and_says_so() -> None:
    factory = FakeRunnerFactory({"mailer": []}, keep_open=False)

    async def scenario() -> list[OutgoingMessage]:
        pool = SessionPool(factory)
        try:
            await pool.send("mailer", "go")
            return await _take(pool, 2)
        finally:
            await pool.close()

    [idle, notice] = _run(scenario())

    assert idle == AgentStatusChanged(agent_id="mailer", status=AgentStatus.IDLE)
    assert isinstance(notice, AgentReplied)
    assert notice.agent_id == "mailer"
    assert factory.runners[0].closed


def test_after_a_session_ends_the_next_message_starts_a_new_one() -> None:
    factory = FakeRunnerFactory({"mailer": []}, keep_open=False)

    async def scenario() -> None:
        pool = SessionPool(factory)
        try:
            await pool.send("mailer", "first")
            await _take(pool, 2)
            await pool.send("mailer", "second")
        finally:
            await pool.close()

    _run(scenario())

    assert factory.started == ["mailer", "mailer"]


def test_closing_closes_every_session() -> None:
    factory = FakeRunnerFactory()

    async def scenario() -> None:
        pool = SessionPool(factory)
        await pool.send("chelo", "hi")
        await pool.send("mailer", "hi")
        await pool.close()

    _run(scenario())

    assert all(runner.closed for runner in factory.runners)
    assert len(factory.runners) == 2


def test_closing_a_pool_with_no_sessions_is_fine() -> None:
    _run(SessionPool(FakeRunnerFactory()).close())


def test_a_message_can_be_published_to_the_outgoing_stream() -> None:
    notice = AgentReplied(agent_id="chelo", text="hi")

    async def scenario() -> list[OutgoingMessage]:
        pool = SessionPool(FakeRunnerFactory())
        await pool.publish(notice)
        return await _take(pool, 1)

    assert _run(scenario()) == [notice]


def test_waiting_for_the_user_and_resuming_are_reported_for_that_agent() -> None:
    async def scenario() -> list[OutgoingMessage]:
        pool = SessionPool(FakeRunnerFactory())
        try:
            await pool.send("mailer", "go")
            await pool.set_waiting("mailer", True)
            await pool.set_waiting("mailer", False)
            return await _take(pool, 2)
        finally:
            await pool.close()

    assert _run(scenario()) == [
        AgentStatusChanged(agent_id="mailer", status=AgentStatus.WAITING_FOR_INPUT),
        AgentStatusChanged(agent_id="mailer", status=AgentStatus.WORKING),
    ]


def test_waiting_for_an_agent_whose_session_is_gone_does_nothing() -> None:
    async def scenario() -> None:
        pool = SessionPool(FakeRunnerFactory())
        await pool.set_waiting("ghost", True)

    _run(scenario())


def test_a_request_is_blamed_on_the_agent_doing_the_work_not_on_the_orchestrator() -> None:
    factory = FakeRunnerFactory({"chelo": [SubagentStarted("t1", "writer")]})

    async def scenario() -> tuple[str, str]:
        pool = SessionPool(factory)
        try:
            await pool.send("chelo", "delegate")
            await _take(pool, 1)
            return await pool.actor_for("chelo"), await pool.actor_for("mailer")
        finally:
            await pool.close()

    assert _run(scenario()) == ("writer", "mailer")


def test_a_session_that_ends_without_ever_finishing_a_turn_is_discarded() -> None:
    factory = FakeRunnerFactory({"mailer": [TurnFinished(is_error=True)]}, keep_open=False)

    async def scenario() -> None:
        pool = SessionPool(factory)
        try:
            await pool.send("mailer", "go")
            await _take(pool, 3)
        finally:
            await pool.close()

    _run(scenario())

    assert factory.discarded == ["mailer"]


def test_a_session_that_did_work_before_ending_is_kept() -> None:
    script: list[ClaudeEvent] = [AssistantText("done"), TurnFinished(is_error=False)]
    factory = FakeRunnerFactory({"mailer": script}, keep_open=False)

    async def scenario() -> None:
        pool = SessionPool(factory)
        try:
            await pool.send("mailer", "go")
            await _take(pool, 3)
        finally:
            await pool.close()

    _run(scenario())

    assert factory.discarded == []


def test_a_snapshot_collects_what_every_open_session_is_doing() -> None:
    async def scenario() -> list[OutgoingMessage]:
        pool = SessionPool(FakeRunnerFactory())
        try:
            await pool.send("chelo", "hi")
            await pool.send("mailer", "hi")
            return pool.snapshot()
        finally:
            await pool.close()

    assert sorted(_run(scenario()), key=lambda m: str(getattr(m, "agent_id", ""))) == [
        _working("chelo"),
        _working("mailer"),
    ]


def test_there_is_nothing_to_snapshot_before_any_session_opens() -> None:
    assert SessionPool(FakeRunnerFactory()).snapshot() == []


def test_ending_an_agent_closes_its_session_and_forgets_its_conversation() -> None:
    factory = FakeRunnerFactory()

    async def scenario() -> None:
        pool = SessionPool(factory)
        await pool.send("mailer", "hello")
        await pool.end("mailer")
        await pool.close()

    _run(scenario())

    assert factory.runners[0].closed
    assert factory.discarded == ["mailer"]


def test_ending_an_agent_leaves_the_others_running() -> None:
    factory = FakeRunnerFactory()

    async def scenario() -> tuple[bool, bool]:
        pool = SessionPool(factory)
        await pool.send("mailer", "hello")
        await pool.send("writer", "hello")
        await pool.end("mailer")
        still_open = (factory.runners[0].closed, factory.runners[1].closed)
        await pool.close()
        return still_open

    assert _run(scenario()) == (True, False)


def test_ending_an_agent_that_never_started_still_forgets_its_conversation() -> None:
    factory = FakeRunnerFactory()

    async def scenario() -> None:
        pool = SessionPool(factory)
        await pool.end("mailer")
        await pool.close()

    _run(scenario())

    assert factory.discarded == ["mailer"]
    assert factory.runners == []


def test_after_ending_an_agent_the_next_message_starts_a_new_session() -> None:
    factory = FakeRunnerFactory()

    async def scenario() -> None:
        pool = SessionPool(factory)
        await pool.send("mailer", "one")
        await pool.end("mailer")
        await pool.send("mailer", "two")
        await pool.close()

    _run(scenario())

    assert factory.started == ["mailer", "mailer"]


async def _nothing_more_comes(pool: SessionPool) -> bool:
    try:
        await asyncio.wait_for(_take(pool, 1), 0.2)
    except TimeoutError:
        return True
    return False


async def _until_closed(runner: FakeClaudeRunner) -> None:
    while not runner.closed:
        await asyncio.sleep(0)


def test_an_agent_that_starts_fresh_each_task_ends_its_session_once_the_task_is_done() -> None:
    script: list[ClaudeEvent] = [
        AssistantText("done"),
        TurnFinished(is_error=False, total_cost_usd=0.1),
    ]
    factory = FakeRunnerFactory({"lead": script})

    async def scenario() -> tuple[list[OutgoingMessage], bool]:
        pool = SessionPool(factory, fresh_each_task=lambda agent: agent == "lead")
        try:
            await pool.send("lead", "go")
            heard = await _take(pool, 3)
            await _until_closed(factory.runners[0])
            return heard, await _nothing_more_comes(pool)
        finally:
            await pool.close()

    heard, silent = _run(scenario())

    assert [type(message).__name__ for message in heard] == [
        "AgentReplied",
        "AgentStatusChanged",
        "AgentUsageReported",
    ]
    assert silent  # no "this session ended" notice: it ended on purpose
    assert factory.discarded == ["lead"]


def test_after_a_fresh_task_the_next_message_starts_a_new_conversation() -> None:
    script: list[ClaudeEvent] = [TurnFinished(is_error=False)]
    factory = FakeRunnerFactory({"lead": script})

    async def scenario() -> None:
        pool = SessionPool(factory, fresh_each_task=lambda _: True)
        try:
            await pool.send("lead", "one")
            await _until_closed(factory.runners[0])
            await pool.send("lead", "two")
        finally:
            await pool.close()

    _run(scenario())

    assert factory.started == ["lead", "lead"]


def test_an_agent_that_does_not_start_fresh_keeps_its_session_after_a_task() -> None:
    script: list[ClaudeEvent] = [TurnFinished(is_error=False)]
    factory = FakeRunnerFactory({"lead": script})

    async def scenario() -> bool:
        pool = SessionPool(factory)
        try:
            await pool.send("lead", "go")
            await _take(pool, 1)
            await asyncio.sleep(0.05)
            return factory.runners[0].closed
        finally:
            await pool.close()

    assert _run(scenario()) is False
    assert factory.discarded == []


def test_a_task_that_failed_does_not_end_the_session_of_an_agent_that_starts_fresh() -> None:
    factory = FakeRunnerFactory({"lead": [TurnFinished(is_error=True)]})

    async def scenario() -> bool:
        pool = SessionPool(factory, fresh_each_task=lambda _: True)
        try:
            await pool.send("lead", "go")
            await _take(pool, 2)
            await asyncio.sleep(0.05)
            return factory.runners[0].closed
        finally:
            await pool.close()

    assert _run(scenario()) is False
