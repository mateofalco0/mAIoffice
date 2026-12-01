import pytest
from pydantic import ValidationError

from office_protocol.agent_dismiss_requested import AgentDismissRequested
from office_protocol.orchestrator import ORCHESTRATOR_NAME


def test_builds_with_the_message_type_filled_in() -> None:
    message = AgentDismissRequested(name="code-reviewer")

    assert message.type == "agent_dismiss_requested"
    assert message.name == "code-reviewer"


@pytest.mark.parametrize("bad_name", ["Code-Reviewer", "code reviewer", "../secrets", ""])
def test_rejects_a_name_that_is_not_lowercase_words_joined_by_hyphens(bad_name: str) -> None:
    with pytest.raises(ValidationError):
        AgentDismissRequested(name=bad_name)


def test_the_orchestrator_cannot_be_dismissed() -> None:
    with pytest.raises(ValidationError, match="reserved"):
        AgentDismissRequested(name=ORCHESTRATOR_NAME)


def test_rejects_unknown_fields() -> None:
    with pytest.raises(ValidationError):
        AgentDismissRequested.model_validate({"name": "mailer", "force": True})
