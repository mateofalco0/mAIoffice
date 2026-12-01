import asyncio
import contextlib

import pytest
from fake_agent_catalog import FakeAgentCatalog
from fake_console import FakeConsole
from fake_link import FakeLink
from fake_permission_answers import FakePermissionAnswers
from fake_sector_names import FakeSectorNames
from fake_sessions import FakeSessions
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.message import parse_message
from office_protocol.session_opened import SessionOpened

from office_connector.connector import Connector

CHAT = ChatMessageSent(agent_id="chelo", text="hi").model_dump_json()
OPENED = SessionOpened(account="ana@example.com").model_dump_json()
TIMEOUT_SECONDS = 5


def _run(connector: Connector) -> None:
    asyncio.run(asyncio.wait_for(connector.run(), TIMEOUT_SECONDS))


def _connector(
    link: FakeLink, sessions: FakeSessions, console: FakeConsole | None = None
) -> Connector:
    return Connector(
        link,
        sessions,
        console or FakeConsole(),
        FakeAgentCatalog(),
        FakePermissionAnswers(),
        FakeSectorNames(),
    )


def test_it_tells_the_user_which_account_it_is_working_for() -> None:
    console = FakeConsole()

    _run(_connector(FakeLink([OPENED]), FakeSessions(keep_open=True), console))

    assert any("ana@example.com" in line for line in console.lines)


def test_a_chat_message_reaches_the_agents_session_and_its_status_is_sent_on() -> None:
    link = FakeLink([CHAT])
    sessions = FakeSessions(keep_open=True)

    _run(_connector(link, sessions))

    assert sessions.sent == [("chelo", "hi")]
    assert [parse_message(raw) for raw in link.sent] == [
        AgentStatusChanged(agent_id="chelo", status=AgentStatus.WORKING)
    ]


def test_whatever_the_sessions_report_is_sent_to_the_server() -> None:
    reply = AgentReplied(agent_id="mailer", text="done")
    link = FakeLink([], keep_open=True)

    _run(_connector(link, FakeSessions([reply])))

    assert [parse_message(raw) for raw in link.sent] == [reply]


def test_a_message_it_cannot_understand_is_reported_and_skipped() -> None:
    console = FakeConsole()
    link = FakeLink(["not json", CHAT])
    sessions = FakeSessions(keep_open=True)

    _run(_connector(link, sessions, console))

    assert len(console.lines) == 1
    assert sessions.sent == [("chelo", "hi")]


def test_it_stops_when_the_server_goes_away() -> None:
    _run(_connector(FakeLink([]), FakeSessions(keep_open=True)))


def test_it_stops_when_the_sessions_stop_reporting() -> None:
    _run(_connector(FakeLink([], keep_open=True), FakeSessions()))


def test_a_failure_is_not_swallowed() -> None:
    link = FakeLink([CHAT], fail_on_send=True)

    with pytest.raises(RuntimeError):
        _run(_connector(link, FakeSessions(keep_open=True)))


def test_after_joining_it_tells_the_server_what_every_agent_is_doing_right_now() -> None:
    working = AgentStatusChanged(agent_id="mailer", status=AgentStatus.WORKING)
    link = FakeLink([OPENED])

    _run(_connector(link, FakeSessions(keep_open=True, snapshot=[working])))

    assert [parse_message(raw) for raw in link.sent] == [working]


def test_cancelling_the_connector_leaves_none_of_its_halves_running() -> None:
    async def scenario() -> int:
        connector = _connector(FakeLink([], keep_open=True), FakeSessions(keep_open=True))
        task = asyncio.create_task(connector.run())
        await asyncio.sleep(0.05)

        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task

        return len([other for other in asyncio.all_tasks() if other is not asyncio.current_task()])

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == 0
