from office_protocol.agent_summary import AgentSummary
from office_protocol.agent_updated import AgentUpdated


def test_carries_the_agent_as_it_is_now() -> None:
    summary = AgentSummary(name="mailer", description="Writes mail", sector=1)

    message = AgentUpdated(agent=summary)

    assert message.type == "agent_updated"
    assert message.agent == summary
