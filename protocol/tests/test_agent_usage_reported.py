import pytest
from pydantic import ValidationError

from office_protocol.agent_usage_reported import AgentUsageReported


def test_reports_what_an_agent_has_spent_so_far() -> None:
    message = AgentUsageReported(agent_id="chelo", total_cost_usd=0.114, turns=2)

    assert message.type == "agent_usage_reported"
    assert message.total_cost_usd == 0.114


def test_nothing_spent_yet_is_valid() -> None:
    assert AgentUsageReported(agent_id="chelo", total_cost_usd=0, turns=0).turns == 0


@pytest.mark.parametrize("field", ["total_cost_usd", "turns"])
def test_rejects_negative_numbers(field: str) -> None:
    fields: dict[str, object] = {"agent_id": "chelo", "total_cost_usd": 0.1, "turns": 1}

    with pytest.raises(ValidationError):
        AgentUsageReported.model_validate({**fields, field: -1})


def test_rejects_an_empty_agent_id() -> None:
    with pytest.raises(ValidationError):
        AgentUsageReported(agent_id="", total_cost_usd=0, turns=0)
