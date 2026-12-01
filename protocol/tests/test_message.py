import json

import pytest
from pydantic import ValidationError

from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.message import parse_message
from office_protocol.session_opened import SessionOpened


def test_parses_a_status_change() -> None:
    raw = json.dumps({"type": "agent_status_changed", "agent_id": "builder", "status": "working"})

    assert parse_message(raw) == AgentStatusChanged(agent_id="builder", status=AgentStatus.WORKING)


def test_parses_a_chat_message() -> None:
    raw = json.dumps({"type": "chat_message_sent", "agent_id": "orchestrator", "text": "hi"})

    assert parse_message(raw) == ChatMessageSent(agent_id="orchestrator", text="hi")


def test_parses_an_agent_creation_request() -> None:
    created = AgentCreateRequested(
        name="mailer",
        description="Writes emails",
        model="claude-sonnet-5-5",
        instructions="Draft emails.",
    )

    assert parse_message(created.model_dump_json()) == created


def test_parses_bytes_as_well_as_text() -> None:
    raw = b'{"type": "chat_message_sent", "agent_id": "orchestrator", "text": "hi"}'

    assert parse_message(raw) == ChatMessageSent(agent_id="orchestrator", text="hi")


def test_rejects_an_unknown_message_type() -> None:
    with pytest.raises(ValidationError):
        parse_message('{"type": "agent_exploded", "agent_id": "builder"}')


def test_rejects_text_that_is_not_json() -> None:
    with pytest.raises(ValidationError):
        parse_message("not json")


def test_rejects_a_known_type_with_invalid_content() -> None:
    with pytest.raises(ValidationError):
        parse_message('{"type": "chat_message_sent", "agent_id": "orchestrator", "text": " "}')


def test_parses_a_session_opened_notice() -> None:
    raw = '{"type": "session_opened", "pairing_code": "abc123"}'

    assert parse_message(raw) == SessionOpened(pairing_code="abc123")


def test_parses_an_agent_reply() -> None:
    raw = '{"type": "agent_replied", "agent_id": "chelo", "text": "done"}'

    assert parse_message(raw) == AgentReplied(agent_id="chelo", text="done")
