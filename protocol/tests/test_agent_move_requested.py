import pytest
from pydantic import ValidationError

from office_protocol.agent_move_requested import AgentMoveRequested
from office_protocol.message import parse_message
from office_protocol.orchestrator import ORCHESTRATOR_NAME
from office_protocol.sector_slot import SECTOR_COUNT


def test_builds_with_the_message_type_filled_in() -> None:
    message = AgentMoveRequested(name="code-reviewer", sector=2)

    assert message.type == "agent_move_requested"
    assert (message.name, message.sector) == ("code-reviewer", 2)


def test_is_read_back_as_itself() -> None:
    message = AgentMoveRequested(name="mailer", sector=1)

    assert parse_message(message.model_dump_json()) == message


@pytest.mark.parametrize("bad_name", ["Code-Reviewer", "../secrets", ""])
def test_rejects_a_name_that_is_not_lowercase_words_joined_by_hyphens(bad_name: str) -> None:
    with pytest.raises(ValidationError):
        AgentMoveRequested(name=bad_name, sector=0)


@pytest.mark.parametrize("bad_sector", [-1, SECTOR_COUNT])
def test_rejects_a_sector_that_does_not_exist(bad_sector: int) -> None:
    with pytest.raises(ValidationError):
        AgentMoveRequested(name="mailer", sector=bad_sector)


def test_the_orchestrator_cannot_be_moved() -> None:
    with pytest.raises(ValidationError, match="reserved"):
        AgentMoveRequested(name=ORCHESTRATOR_NAME, sector=1)
