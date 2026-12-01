import pytest
from pydantic import ValidationError

from office_protocol.conversation_reset_requested import ConversationResetRequested


def test_builds_with_the_message_type_filled_in() -> None:
    message = ConversationResetRequested(agent_id="chelo")

    assert message.type == "conversation_reset_requested"
    assert message.agent_id == "chelo"


def test_rejects_a_blank_agent() -> None:
    with pytest.raises(ValidationError):
        ConversationResetRequested(agent_id=" ")
