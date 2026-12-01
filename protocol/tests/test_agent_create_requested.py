import pytest
from pydantic import ValidationError

from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.orchestrator import ORCHESTRATOR_NAME


def _valid_fields() -> dict[str, object]:
    return {
        "name": "code-reviewer",
        "description": "Reviews pull requests",
        "tools": ["Read", "Grep"],
        "model": "claude-sonnet-5-5",
        "instructions": "You review code and report problems.",
    }


def test_builds_with_the_message_type_filled_in() -> None:
    message = AgentCreateRequested.model_validate(_valid_fields())

    assert message.type == "agent_create_requested"
    assert message.tools == ("Read", "Grep")


def test_tools_default_to_none_listed() -> None:
    fields = _valid_fields()
    del fields["tools"]

    message = AgentCreateRequested.model_validate(fields)

    assert message.tools == ()


@pytest.mark.parametrize(
    "bad_name", ["Code-Reviewer", "code reviewer", "-reviewer", "reviewer-", "code--reviewer", ""]
)
def test_rejects_a_name_that_is_not_lowercase_words_joined_by_hyphens(bad_name: str) -> None:
    with pytest.raises(ValidationError):
        AgentCreateRequested.model_validate({**_valid_fields(), "name": bad_name})


@pytest.mark.parametrize("field", ["description", "model", "instructions"])
def test_rejects_blank_required_text(field: str) -> None:
    with pytest.raises(ValidationError):
        AgentCreateRequested.model_validate({**_valid_fields(), field: "   "})


def test_rejects_a_blank_tool_name() -> None:
    with pytest.raises(ValidationError):
        AgentCreateRequested.model_validate({**_valid_fields(), "tools": ["Read", " "]})


def test_rejects_the_reserved_orchestrator_name() -> None:
    with pytest.raises(ValidationError):
        AgentCreateRequested.model_validate({**_valid_fields(), "name": ORCHESTRATOR_NAME})


def test_the_turn_limit_is_optional() -> None:
    assert AgentCreateRequested.model_validate(_valid_fields()).max_turns is None


def test_accepts_a_turn_limit() -> None:
    message = AgentCreateRequested.model_validate({**_valid_fields(), "max_turns": 5})

    assert message.max_turns == 5


@pytest.mark.parametrize("bad_limit", [0, -3])
def test_rejects_a_turn_limit_below_one(bad_limit: int) -> None:
    with pytest.raises(ValidationError):
        AgentCreateRequested.model_validate({**_valid_fields(), "max_turns": bad_limit})


def test_the_agent_goes_to_the_first_sector_unless_told_otherwise() -> None:
    assert AgentCreateRequested.model_validate(_valid_fields()).sector == 0


def test_accepts_the_sector_the_agent_belongs_to() -> None:
    assert AgentCreateRequested.model_validate({**_valid_fields(), "sector": 3}).sector == 3


@pytest.mark.parametrize("bad_sector", [-1, 4])
def test_rejects_a_sector_that_does_not_exist(bad_sector: int) -> None:
    with pytest.raises(ValidationError):
        AgentCreateRequested.model_validate({**_valid_fields(), "sector": bad_sector})


def test_the_agent_does_not_use_connected_apps_nor_start_fresh_each_task_unless_told() -> None:
    message = AgentCreateRequested.model_validate(_valid_fields())

    assert (message.connectors, message.fresh_each_task) == (False, False)


def test_accepts_connected_apps_and_a_fresh_start_for_each_task() -> None:
    message = AgentCreateRequested.model_validate(
        {**_valid_fields(), "connectors": True, "fresh_each_task": True}
    )

    assert (message.connectors, message.fresh_each_task) == (True, True)
