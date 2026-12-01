import asyncio

import pytest
from fake_agent_catalog import FakeAgentCatalog
from fake_claude_runner import FakeClaudeRunner
from fake_console import FakeConsole
from fake_link import FakeLink
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.message import parse_message
from office_protocol.session_opened import SessionOpened

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.thinking import Thinking
from office_connector.claude_events.turn_finished import TurnFinished
from office_connector.connector import Connector

CHAT = ChatMessageSent(agent_id="chelo", text="hi").model_dump_json()
OPENED = SessionOpened(pairing_code="secret-code").model_dump_json()
TIMEOUT_SECONDS = 5


def _run(connector: Connector) -> None:
    asyncio.run(asyncio.wait_for(connector.run(), TIMEOUT_SECONDS))


def test_it_shows_the_pairing_code_to_the_user() -> None:
    console = FakeConsole()

    _run(
        Connector(FakeLink([OPENED]), FakeClaudeRunner(keep_open=True), console, FakeAgentCatalog())
    )

    assert any("secret-code" in line for line in console.lines)


def test_a_chat_message_reaches_claude_and_chelo_is_reported_working() -> None:
    link = FakeLink([CHAT])
    runner = FakeClaudeRunner(keep_open=True)

    _run(Connector(link, runner, FakeConsole(), FakeAgentCatalog()))

    assert runner.sent == ["hi"]
    assert [parse_message(raw) for raw in link.sent] == [
        AgentStatusChanged(agent_id="chelo", status=AgentStatus.WORKING)
    ]


def test_what_claude_does_is_sent_to_the_server() -> None:
    link = FakeLink([], keep_open=True)
    runner = FakeClaudeRunner([Thinking(), AssistantText("hello"), TurnFinished(is_error=False)])

    _run(Connector(link, runner, FakeConsole(), FakeAgentCatalog()))

    assert [parse_message(raw) for raw in link.sent] == [
        AgentStatusChanged(agent_id="chelo", status=AgentStatus.WORKING),
        AgentReplied(agent_id="chelo", text="hello"),
        AgentStatusChanged(agent_id="chelo", status=AgentStatus.IDLE),
    ]


def test_a_message_it_cannot_understand_is_reported_and_skipped() -> None:
    console = FakeConsole()
    link = FakeLink(["not json", CHAT])
    runner = FakeClaudeRunner(keep_open=True)

    _run(Connector(link, runner, console, FakeAgentCatalog()))

    assert len(console.lines) == 1
    assert runner.sent == ["hi"]


def test_it_stops_when_the_server_goes_away() -> None:
    _run(
        Connector(FakeLink([]), FakeClaudeRunner(keep_open=True), FakeConsole(), FakeAgentCatalog())
    )


def test_it_stops_when_claude_goes_away() -> None:
    _run(
        Connector(
            FakeLink([], keep_open=True), FakeClaudeRunner(), FakeConsole(), FakeAgentCatalog()
        )
    )


def test_a_failure_is_not_swallowed() -> None:
    link = FakeLink([CHAT], fail_on_send=True)

    with pytest.raises(RuntimeError):
        _run(Connector(link, FakeClaudeRunner(keep_open=True), FakeConsole(), FakeAgentCatalog()))
