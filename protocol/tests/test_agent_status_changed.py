import pytest
from pydantic import ValidationError

from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged


def test_builds_with_the_message_type_filled_in() -> None:
    message = AgentStatusChanged(agent_id="builder", status=AgentStatus.WORKING)

    assert message.type == "agent_status_changed"


def test_rejects_an_empty_agent_id() -> None:
    with pytest.raises(ValidationError):
        AgentStatusChanged(agent_id="", status=AgentStatus.IDLE)


def test_rejects_an_unknown_status() -> None:
    with pytest.raises(ValidationError):
        AgentStatusChanged.model_validate({"agent_id": "builder", "status": "sleeping"})


def test_rejects_unexpected_fields() -> None:
    with pytest.raises(ValidationError):
        AgentStatusChanged.model_validate(
            {"agent_id": "builder", "status": "idle", "mood": "happy"}
        )


def test_is_immutable() -> None:
    message = AgentStatusChanged(agent_id="builder", status=AgentStatus.IDLE)

    with pytest.raises(ValidationError):
        message.agent_id = "reviewer"
