from typing import Protocol

from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary


class AgentCatalog(Protocol):
    def list_agents(self) -> list[AgentSummary]: ...

    def create(self, request: AgentCreateRequested) -> AgentSummary: ...

    def dismiss(self, name: str) -> None: ...
