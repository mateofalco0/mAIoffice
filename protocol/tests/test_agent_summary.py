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
