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


def test_says_how_full_the_context_is_and_how_big_the_window_is() -> None:
    message = AgentUsageReported(
        agent_id="chelo", total_cost_usd=0.1, turns=1, context_tokens=32000, context_window=1000000
    )

    assert (message.context_tokens, message.context_window) == (32000, 1000000)


def test_the_context_is_unknown_until_it_is_measured() -> None:
    message = AgentUsageReported(agent_id="chelo", total_cost_usd=0, turns=0)

    assert (message.context_tokens, message.context_window) == (0, 0)


@pytest.mark.parametrize("field", ["context_tokens", "context_window"])
def test_rejects_a_negative_context(field: str) -> None:
    fields: dict[str, object] = {"agent_id": "chelo", "total_cost_usd": 0.1, "turns": 1}

    with pytest.raises(ValidationError):
        AgentUsageReported.model_validate({**fields, field: -1})
