from office_protocol.agent_created import AgentCreated
from office_protocol.agent_summary import AgentSummary


def test_confirms_the_agent_that_was_created() -> None:
    message = AgentCreated(agent=AgentSummary(name="mailer", description="Writes email"))

    assert message.type == "agent_created"
    assert message.agent.name == "mailer"
