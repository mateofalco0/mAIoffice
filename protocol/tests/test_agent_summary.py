import pytest
from pydantic import ValidationError

from office_protocol.agent_summary import AgentSummary


def test_describes_an_agent_by_name_and_purpose() -> None:
    summary = AgentSummary(name="code-reviewer", description="Reviews pull requests")

    assert summary.name == "code-reviewer"


@pytest.mark.parametrize("blank", ["", "  "])
def test_rejects_a_blank_name_or_description(blank: str) -> None:
    with pytest.raises(ValidationError):
        AgentSummary(name=blank, description="Reviews pull requests")
    with pytest.raises(ValidationError):
        AgentSummary(name="code-reviewer", description=blank)


def test_says_which_sector_the_agent_works_in() -> None:
    assert AgentSummary(name="mailer", description="Writes", sector=2).sector == 2


def test_an_agent_with_no_sector_is_in_the_first_one() -> None:
    assert AgentSummary(name="mailer", description="Writes").sector == 0


def test_rejects_a_sector_that_does_not_exist() -> None:
    with pytest.raises(ValidationError):
        AgentSummary(name="mailer", description="Writes", sector=4)


def test_carries_the_definition_the_agent_was_made_from() -> None:
    summary = AgentSummary(
        name="mailer",
        description="Writes",
        model="haiku",
        tools=("Read", "Write"),
        instructions="Be brief.",
        max_turns=4,
        connectors=("gmail",),
    )

    assert (summary.model, summary.tools, summary.instructions) == (
        "haiku",
        ("Read", "Write"),
        "Be brief.",
    )
    assert (summary.max_turns, summary.connectors) == (4, ("gmail",))


def test_an_agent_written_by_hand_may_say_little_about_itself() -> None:
    summary = AgentSummary(name="mailer", description="Writes")

    assert (summary.model, summary.tools, summary.instructions) == ("", (), "")
    assert (summary.max_turns, summary.connectors) == (None, ())
