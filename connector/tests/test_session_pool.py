import asyncio
from collections.abc import Awaitable

from fake_runner_factory import FakeRunnerFactory
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_usage_reported import AgentUsageReported

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.claude_event import ClaudeEvent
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
