import pytest
from pydantic import ValidationError

from office_protocol.agent_dismissal_failed import AgentDismissalFailed


def test_builds_with_the_message_type_filled_in() -> None:
    message = AgentDismissalFailed(name="mailer", reason="There is no agent with that name.")

    assert message.type == "agent_dismissal_failed"
    assert message.reason == "There is no agent with that name."


def test_rejects_a_blank_reason() -> None:
    with pytest.raises(ValidationError):
        AgentDismissalFailed(name="mailer", reason=" ")
