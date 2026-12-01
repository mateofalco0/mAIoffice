import json

import pytest
from pydantic import ValidationError

from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_dismiss_requested import AgentDismissRequested
from office_protocol.agent_dismissal_failed import AgentDismissalFailed
from office_protocol.agent_dismissed import AgentDismissed
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_summary import AgentSummary
from office_protocol.agent_update_failed import AgentUpdateFailed
from office_protocol.agent_update_requested import AgentUpdateRequested
from office_protocol.agent_updated import AgentUpdated
from office_protocol.agent_usage_reported import AgentUsageReported
from office_protocol.agents_list_requested import AgentsListRequested
from office_protocol.agents_listed import AgentsListed
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.connector_status_changed import ConnectorStatusChanged
from office_protocol.conversation_reset import ConversationReset
from office_protocol.conversation_reset_requested import ConversationResetRequested
from office_protocol.message import parse_message
from office_protocol.permission_answered import PermissionAnswered
from office_protocol.permission_outcome import PermissionOutcome
from office_protocol.permission_requested import PermissionRequested
from office_protocol.permission_resolved import PermissionResolved
from office_protocol.sector_rename_requested import SectorRenameRequested
from office_protocol.sectors_listed import SectorsListed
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
    raw = '{"type": "session_opened", "account": "ana@example.com"}'

    assert parse_message(raw) == SessionOpened(account="ana@example.com")


def test_parses_an_agent_reply() -> None:
    raw = '{"type": "agent_replied", "agent_id": "chelo", "text": "done"}'

    assert parse_message(raw) == AgentReplied(agent_id="chelo", text="done")


def test_parses_the_new_agent_messages() -> None:
    summary = AgentSummary(name="mailer", description="Writes email")
    messages = [
        AgentsListRequested(),
        AgentsListed(agents=(summary,)),
        AgentCreated(agent=summary),
        AgentCreationFailed(name="mailer", reason="It already exists"),
    ]

    for message in messages:
        assert parse_message(message.model_dump_json()) == message


def test_parses_the_dismissal_messages() -> None:
    messages = [
        AgentDismissRequested(name="mailer"),
        AgentDismissed(name="mailer"),
        AgentDismissalFailed(name="mailer", reason="There is no agent with that name."),
    ]

    for message in messages:
        assert parse_message(message.model_dump_json()) == message


def test_parses_the_conversation_reset_messages() -> None:
    for message in (
        ConversationResetRequested(agent_id="chelo"),
        ConversationReset(agent_id="chelo"),
    ):
        assert parse_message(message.model_dump_json()) == message


def test_parses_the_permission_messages() -> None:
    requested = PermissionRequested(
        request_id="r-1", agent_id="builder", tool_name="Bash", summary="ls"
    )
    answered = PermissionAnswered(request_id="r-1", allowed=True)

    assert parse_message(requested.model_dump_json()) == requested
    assert parse_message(answered.model_dump_json()) == answered


def test_parses_a_usage_report() -> None:
    message = AgentUsageReported(agent_id="chelo", total_cost_usd=0.2, turns=3)

    assert parse_message(message.model_dump_json()) == message


def test_parses_a_resolved_permission() -> None:
    message = PermissionResolved(request_id="r-1", outcome=PermissionOutcome.DENIED)

    assert parse_message(message.model_dump_json()) == message


def test_parses_a_connector_status() -> None:
    message = ConnectorStatusChanged(online=False)

    assert parse_message(message.model_dump_json()) == message


def test_parses_the_sector_messages() -> None:
    names = ("Development", "Email", "Documents", "General")
    for message in (SectorRenameRequested(slot=1, name="Mail"), SectorsListed(names=names)):
        assert parse_message(message.model_dump_json()) == message


def test_parses_the_update_messages() -> None:
    update = AgentUpdateRequested(
        name="mailer", description="Writes", model="haiku", instructions="Be brief."
    )
    messages = [
        update,
        AgentUpdated(agent=AgentSummary(name="mailer", description="Writes")),
        AgentUpdateFailed(name="mailer", reason="No such agent."),
    ]

    for message in messages:
        assert parse_message(message.model_dump_json()) == message
