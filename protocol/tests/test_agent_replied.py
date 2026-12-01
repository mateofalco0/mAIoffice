import pytest
from pydantic import ValidationError

from office_protocol.agent_replied import AgentReplied


def test_builds_with_the_message_type_filled_in() -> None:
    message = AgentReplied(agent_id="chelo", text="Done, the page is ready")

    assert message.type == "agent_replied"


def test_rejects_blank_text() -> None:
    with pytest.raises(ValidationError):
        AgentReplied(agent_id="chelo", text="   ")


def test_rejects_an_empty_agent_id() -> None:
    with pytest.raises(ValidationError):
        AgentReplied(agent_id="", text="hello")
