import pytest
from pydantic import ValidationError

from office_protocol.agent_update_requested import AgentUpdateRequested
from office_protocol.orchestrator import ORCHESTRATOR_NAME


def _fields() -> dict[str, object]:
    return {
        "name": "code-reviewer",
        "description": "Reviews pull requests",
        "tools": ["Read", "Grep"],
        "model": "sonnet",
        "instructions": "You review code and report problems.",
        "max_turns": 5,
        "sector": 2,
        "connectors": ["gmail"],
    }


def test_builds_with_the_message_type_filled_in() -> None:
    message = AgentUpdateRequested.model_validate(_fields())

    assert message.type == "agent_update_requested"
    assert (message.name, message.sector, message.connectors) == ("code-reviewer", 2, ("gmail",))


@pytest.mark.parametrize("bad_name", ["Code-Reviewer", "../secrets", "a b", ""])
def test_rejects_a_name_that_is_not_lowercase_words_joined_by_hyphens(bad_name: str) -> None:
    with pytest.raises(ValidationError):
        AgentUpdateRequested.model_validate({**_fields(), "name": bad_name})


def test_the_orchestrator_cannot_be_rewritten() -> None:
    with pytest.raises(ValidationError, match="reserved"):
        AgentUpdateRequested.model_validate({**_fields(), "name": ORCHESTRATOR_NAME})


@pytest.mark.parametrize("field", ["description", "model", "instructions"])
def test_rejects_blank_required_text(field: str) -> None:
    with pytest.raises(ValidationError):
        AgentUpdateRequested.model_validate({**_fields(), field: "  "})


def test_rejects_unknown_fields() -> None:
    with pytest.raises(ValidationError):
        AgentUpdateRequested.model_validate({**_fields(), "admin": True})
