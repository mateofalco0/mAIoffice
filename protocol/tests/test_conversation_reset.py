import pytest
from pydantic import ValidationError

from office_protocol.conversation_reset import ConversationReset


def test_builds_with_the_message_type_filled_in() -> None:
    message = ConversationReset(agent_id="mailer")

    assert message.type == "conversation_reset"
    assert message.agent_id == "mailer"


def test_rejects_a_blank_agent() -> None:
    with pytest.raises(ValidationError):
        ConversationReset(agent_id="")
