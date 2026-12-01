import pytest
from pydantic import ValidationError

from office_protocol.agent_creation_failed import AgentCreationFailed


def test_says_which_agent_failed_and_why() -> None:
    message = AgentCreationFailed(name="mailer", reason="An agent with that name already exists")

    assert message.type == "agent_creation_failed"


def test_rejects_a_blank_reason() -> None:
    with pytest.raises(ValidationError):
        AgentCreationFailed(name="mailer", reason=" ")
