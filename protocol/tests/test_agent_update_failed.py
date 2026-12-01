import pytest
from pydantic import ValidationError

from office_protocol.agent_update_failed import AgentUpdateFailed


def test_says_which_agent_and_why() -> None:
    message = AgentUpdateFailed(name="mailer", reason="That sector is full.")

    assert message.type == "agent_update_failed"
    assert message.reason == "That sector is full."


def test_rejects_a_blank_reason() -> None:
    with pytest.raises(ValidationError):
        AgentUpdateFailed(name="mailer", reason=" ")
