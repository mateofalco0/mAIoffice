from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary
from office_protocol.agent_update_requested import AgentUpdateRequested


class FakeAgentCatalog:
    def __init__(self, existing: list[AgentSummary] | None = None) -> None:
        self.agents = list(existing or [])
        self.failure: Exception | None = None

    def list_agents(self) -> list[AgentSummary]:
        return list(self.agents)

    def create(self, request: AgentCreateRequested) -> AgentSummary:
        if self.failure is not None:
            raise self.failure
        summary = AgentSummary(name=request.name, description=request.description)
        self.agents.append(summary)
        return summary

    def dismiss(self, name: str) -> None:
        if self.failure is not None:
            raise self.failure
        self.agents = [agent for agent in self.agents if agent.name != name]

    def update(self, request: AgentUpdateRequested) -> AgentSummary:
        if self.failure is not None:
            raise self.failure
        summary = AgentSummary(
            name=request.name, description=request.description, sector=request.sector
        )
        self.agents = [summary if agent.name == request.name else agent for agent in self.agents]
        return summary
