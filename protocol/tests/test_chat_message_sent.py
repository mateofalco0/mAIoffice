import pytest
from pydantic import ValidationError

from office_protocol.chat_message_sent import ChatMessageSent


def test_builds_with_the_message_type_filled_in() -> None:
    message = ChatMessageSent(agent_id="orchestrator", text="build the login page")

    assert message.type == "chat_message_sent"


def test_trims_the_text() -> None:
    message = ChatMessageSent(agent_id="orchestrator", text="  hello  ")

    assert message.text == "hello"


@pytest.mark.parametrize("blank_text", ["", "   ", "\n\t"])
def test_rejects_blank_text(blank_text: str) -> None:
    with pytest.raises(ValidationError):
        ChatMessageSent(agent_id="orchestrator", text=blank_text)


def test_rejects_an_empty_agent_id() -> None:
    with pytest.raises(ValidationError):
        ChatMessageSent(agent_id="", text="hello")
