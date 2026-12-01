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
