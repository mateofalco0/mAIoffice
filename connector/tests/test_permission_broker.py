import asyncio

from fake_permission_channel import FakePermissionChannel
from office_protocol.permission_outcome import PermissionOutcome
from office_protocol.permission_requested import PermissionRequested
from office_protocol.permission_resolved import PermissionResolved

from office_connector.permission_broker import PermissionBroker
from office_connector.permission_decision import PermissionDecision

TIMEOUT_SECONDS = 5


async def _decide_after(
    answer: bool | None, *, timeout: float = TIMEOUT_SECONDS
) -> tuple[PermissionDecision, FakePermissionChannel]:
    channel = FakePermissionChannel()
    broker = PermissionBroker(channel, timeout_seconds=timeout)
    pending = asyncio.create_task(broker.decide("mailer", "Bash", {"command": "ls"}))
    request = await channel.first_announcement()
    assert isinstance(request, PermissionRequested)
    if answer is not None:
        broker.answer(request.request_id, answer)
    return await pending, channel


def test_it_asks_the_user_and_marks_the_agent_as_waiting() -> None:
    _, channel = asyncio.run(_decide_after(True))

    request = channel.published[0]
    assert isinstance(request, PermissionRequested)
    assert (request.agent_id, request.tool_name, request.summary) == ("mailer", "Bash", "ls")
    assert channel.waiting == [("mailer", True), ("mailer", False)]


def test_an_allowed_request_is_allowed_and_reported_as_resolved() -> None:
    decision, channel = asyncio.run(_decide_after(True))

    resolved = channel.published[1]
    assert decision.allowed
    assert isinstance(resolved, PermissionResolved)
    assert resolved.outcome is PermissionOutcome.ALLOWED


def test_a_denied_request_is_denied_with_a_reason() -> None:
    decision, channel = asyncio.run(_decide_after(False))

    assert not decision.allowed
    assert decision.message
    resolved = channel.published[1]
    assert isinstance(resolved, PermissionResolved)
    assert resolved.outcome is PermissionOutcome.DENIED


def test_no_answer_in_time_means_no() -> None:
    decision, channel = asyncio.run(_decide_after(None, timeout=0.05))

    assert not decision.allowed
    assert "in time" in (decision.message or "")
    resolved = channel.published[1]
    assert isinstance(resolved, PermissionResolved)
    assert resolved.outcome is PermissionOutcome.TIMED_OUT
    assert channel.waiting[-1] == ("mailer", False)


def test_an_answer_for_a_request_nobody_asked_is_ignored() -> None:
    PermissionBroker(FakePermissionChannel(), timeout_seconds=1).answer("made-up", True)


def test_only_the_first_answer_counts() -> None:
    async def scenario() -> PermissionDecision:
        channel = FakePermissionChannel()
        broker = PermissionBroker(channel, timeout_seconds=TIMEOUT_SECONDS)
        pending = asyncio.create_task(broker.decide("mailer", "Bash", {"command": "ls"}))
        request = await channel.first_announcement()
        assert isinstance(request, PermissionRequested)
        broker.answer(request.request_id, True)
        broker.answer(request.request_id, False)
        return await pending

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)).allowed


def test_two_requests_at_once_are_told_apart() -> None:
    async def scenario() -> list[bool]:
        channel = FakePermissionChannel()
        broker = PermissionBroker(channel, timeout_seconds=TIMEOUT_SECONDS)
        first = asyncio.create_task(broker.decide("a", "Bash", {"command": "one"}))
        second = asyncio.create_task(broker.decide("b", "Bash", {"command": "two"}))
        while len([m for m in channel.published if isinstance(m, PermissionRequested)]) < 2:
            await asyncio.sleep(0)
        requests = [m for m in channel.published if isinstance(m, PermissionRequested)]
        by_agent = {request.agent_id: request.request_id for request in requests}
        broker.answer(by_agent["b"], True)
        broker.answer(by_agent["a"], False)
        return [(await first).allowed, (await second).allowed]

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == [False, True]


def test_the_request_names_the_agent_that_is_really_doing_the_work() -> None:
    async def scenario() -> PermissionRequested:
        channel = FakePermissionChannel()
        channel.actors["chelo"] = "writer"
        broker = PermissionBroker(channel, timeout_seconds=TIMEOUT_SECONDS)
        pending = asyncio.create_task(broker.decide("chelo", "Write", {"file_path": "/a"}))
        request = await channel.first_announcement()
        assert isinstance(request, PermissionRequested)
        broker.answer(request.request_id, True)
        await pending
        return request

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)).agent_id == "writer"
