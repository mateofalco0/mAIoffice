import pytest
from pydantic import ValidationError

from office_protocol.agent_dismissed import AgentDismissed


def test_builds_with_the_message_type_filled_in() -> None:
    message = AgentDismissed(name="mailer")

    assert message.type == "agent_dismissed"
    assert message.name == "mailer"


def test_rejects_a_blank_name() -> None:
    with pytest.raises(ValidationError):
        AgentDismissed(name=" ")
