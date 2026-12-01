import asyncio
import json

import pytest
from fake_peer import FakePeer
from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_summary import AgentSummary
from office_protocol.agent_usage_reported import AgentUsageReported
from office_protocol.agents_list_requested import AgentsListRequested
from office_protocol.agents_listed import AgentsListed
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.message import parse_message
from office_protocol.permission_answered import PermissionAnswered
from office_protocol.permission_requested import PermissionRequested
from pydantic import BaseModel, ValidationError

from office_server.forbidden_message_error import ForbiddenMessageError
from office_server.pairing_registry import PairingRegistry
from office_server.relay import Relay
from office_server.side import Side

CHAT = json.dumps({"type": "chat_message_sent", "agent_id": "orchestrator", "text": "  hi  "})
STATUS = json.dumps({"type": "agent_status_changed", "agent_id": "builder", "status": "working"})
CREATE = json.dumps(
    {
        "type": "agent_create_requested",
        "name": "mailer",
        "description": "Writes emails",
        "model": "claude-sonnet-5-5",
        "instructions": "Draft emails.",
    }
)
SESSION_OPENED = json.dumps({"type": "session_opened", "pairing_code": "abc"})
REPLY = json.dumps({"type": "agent_replied", "agent_id": "chelo", "text": "done"})


def _paired_relay() -> tuple[Relay, str, FakePeer, FakePeer]:
    registry = PairingRegistry()
    connector = FakePeer()
    browser = FakePeer()
    code = registry.open_session(connector)
    registry.attach_browser(code, browser)
    return Relay(registry), code, connector, browser


def test_a_chat_message_from_the_browser_reaches_the_connector_validated() -> None:
    relay, code, connector, browser = _paired_relay()

    asyncio.run(relay.forward(code, Side.BROWSER, CHAT))

    assert parse_message(connector.sent[0]) == ChatMessageSent(agent_id="orchestrator", text="hi")
    assert json.loads(connector.sent[0])["text"] == "hi"
    assert browser.sent == []


def test_an_agent_creation_request_from_the_browser_reaches_the_connector() -> None:
    relay, code, connector, _ = _paired_relay()

    asyncio.run(relay.forward(code, Side.BROWSER, CREATE))

    assert len(connector.sent) == 1


def test_a_status_change_from_the_connector_reaches_the_browser() -> None:
    relay, code, connector, browser = _paired_relay()

    asyncio.run(relay.forward(code, Side.CONNECTOR, STATUS))

    assert len(browser.sent) == 1
    assert connector.sent == []


def test_a_message_with_nobody_to_receive_it_is_dropped() -> None:
    registry = PairingRegistry()
    connector = FakePeer()
    code = registry.open_session(connector)

    asyncio.run(Relay(registry).forward(code, Side.CONNECTOR, STATUS))

    assert connector.sent == []


def test_text_that_is_not_a_valid_message_is_rejected() -> None:
    relay, code, connector, browser = _paired_relay()

    with pytest.raises(ValidationError):
        asyncio.run(relay.forward(code, Side.BROWSER, "not json"))

    assert connector.sent == [] and browser.sent == []


@pytest.mark.parametrize(
    ("sender", "raw"),
    [
        (Side.BROWSER, STATUS),
        (Side.CONNECTOR, CHAT),
        (Side.CONNECTOR, CREATE),
        (Side.BROWSER, SESSION_OPENED),
        (Side.BROWSER, REPLY),
        (Side.CONNECTOR, SESSION_OPENED),
    ],
)
def test_a_side_cannot_send_what_only_the_other_side_may_send(sender: Side, raw: str) -> None:
    relay, code, connector, browser = _paired_relay()

    with pytest.raises(ForbiddenMessageError):
        asyncio.run(relay.forward(code, sender, raw))

    assert connector.sent == [] and browser.sent == []


def test_an_agent_reply_from_the_connector_reaches_the_browser() -> None:
    relay, code, connector, browser = _paired_relay()

    asyncio.run(relay.forward(code, Side.CONNECTOR, REPLY))

    assert json.loads(browser.sent[0])["text"] == "done"
    assert connector.sent == []


def _message_json(message: object) -> str:
    assert isinstance(message, BaseModel)
    return message.model_dump_json()


SUMMARY = AgentSummary(name="mailer", description="Writes email")
FROM_BROWSER = [
    AgentsListRequested(),
    PermissionAnswered(request_id="r-1", allowed=True),
]
FROM_CONNECTOR = [
    AgentsListed(agents=(SUMMARY,)),
    AgentCreated(agent=SUMMARY),
    AgentCreationFailed(name="mailer", reason="It already exists"),
    PermissionRequested(request_id="r-1", agent_id="builder", tool_name="Bash", summary="ls"),
    AgentUsageReported(agent_id="chelo", total_cost_usd=0.1, turns=1),
]


@pytest.mark.parametrize("message", FROM_BROWSER)
def test_the_browser_may_ask_for_the_agent_list_and_answer_permissions(message: BaseModel) -> None:
    relay, code, connector, _ = _paired_relay()

    asyncio.run(relay.forward(code, Side.BROWSER, _message_json(message)))

    assert len(connector.sent) == 1


@pytest.mark.parametrize("message", FROM_CONNECTOR)
def test_the_connector_may_report_agents_and_ask_for_permissions(message: BaseModel) -> None:
    relay, code, _, browser = _paired_relay()

    asyncio.run(relay.forward(code, Side.CONNECTOR, _message_json(message)))

    assert len(browser.sent) == 1


@pytest.mark.parametrize("message", FROM_CONNECTOR)
def test_the_browser_cannot_pose_as_the_connector(message: BaseModel) -> None:
    relay, code, connector, browser = _paired_relay()

    with pytest.raises(ForbiddenMessageError):
        asyncio.run(relay.forward(code, Side.BROWSER, _message_json(message)))

    assert connector.sent == [] and browser.sent == []


@pytest.mark.parametrize("message", FROM_BROWSER)
def test_the_connector_cannot_pose_as_the_browser(message: BaseModel) -> None:
    relay, code, connector, browser = _paired_relay()

    with pytest.raises(ForbiddenMessageError):
        asyncio.run(relay.forward(code, Side.CONNECTOR, _message_json(message)))

    assert connector.sent == [] and browser.sent == []
