from typing import Protocol

from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary
from office_protocol.agent_update_requested import AgentUpdateRequested


class AgentCatalog(Protocol):
    def list_agents(self) -> list[AgentSummary]: ...

    def create(self, request: AgentCreateRequested) -> AgentSummary: ...

    def update(self, request: AgentUpdateRequested) -> AgentSummary: ...

    def move(self, name: str, sector: int) -> AgentSummary: ...

    def dismiss(self, name: str) -> None: ...
