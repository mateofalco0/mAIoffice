import pytest
from pydantic import ValidationError

from office_protocol.agent_summary import AgentSummary
from office_protocol.agents_listed import AgentsListed


def test_lists_the_agents_the_user_already_has() -> None:
    message = AgentsListed(agents=(AgentSummary(name="mailer", description="Writes email"),))

    assert message.type == "agents_listed"
    assert message.agents[0].name == "mailer"


def test_an_empty_list_is_valid() -> None:
    assert AgentsListed(agents=()).agents == ()


def test_rejects_an_agent_without_a_description() -> None:
    with pytest.raises(ValidationError):
        AgentsListed.model_validate({"agents": [{"name": "mailer"}]})
