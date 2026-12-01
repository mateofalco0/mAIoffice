from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary
from office_protocol.agent_update_requested import AgentUpdateRequested

from office_connector.agent_folder import AgentFolder
from office_connector.agent_not_found_error import AgentNotFoundError
from office_connector.agent_settings import DEFAULT_AGENT_SETTINGS, AgentSettings
from office_connector.agent_settings_store import AgentSettingsStore
from office_connector.sector_full_error import SectorFullError

# The five agents of the cheloassistant flow: context, spec-writer, builder, reviewer, approver.
# Each room is drawn with this many desks, and the page draws the same number.
MAX_AGENTS_PER_SECTOR = 5


class OfficeCatalog:
    """The agents in their folder, placed in the office's rooms."""

    def __init__(self, folder: AgentFolder, settings: AgentSettingsStore) -> None:
        self._folder = folder
        self._settings = settings

    def list_agents(self) -> list[AgentSummary]:
        return [self._placed(agent) for agent in self._folder.list_agents()]

    def create(self, request: AgentCreateRequested) -> AgentSummary:
        in_that_room = [agent for agent in self.list_agents() if agent.sector == request.sector]
        if len(in_that_room) >= MAX_AGENTS_PER_SECTOR:
            raise SectorFullError(request.sector)
        summary = self._folder.create(request)
        self._settings.remember(
            request.name,
            AgentSettings(sector=request.sector, connectors=request.connectors),
        )
        return summary.model_copy(
            update={"sector": request.sector, "connectors": request.connectors}
        )

    def update(self, request: AgentUpdateRequested) -> AgentSummary:
        agents = self.list_agents()
        if not any(agent.name == request.name for agent in agents):
            raise AgentNotFoundError(request.name)
        # The agent's own desk is free for it, so staying in its room is always allowed.
        others = [a for a in agents if a.sector == request.sector and a.name != request.name]
        if len(others) >= MAX_AGENTS_PER_SECTOR:
            raise SectorFullError(request.sector)
        summary = self._folder.update(request)
        self._settings.remember(
            request.name, AgentSettings(sector=request.sector, connectors=request.connectors)
        )
        return summary.model_copy(
            update={"sector": request.sector, "connectors": request.connectors}
        )

    def dismiss(self, name: str) -> None:
        self._folder.dismiss(name)
        self._settings.forget(name)

    def _placed(self, agent: AgentSummary) -> AgentSummary:
        settings = self._settings.lookup(agent.name) or DEFAULT_AGENT_SETTINGS
        return agent.model_copy(
            update={"sector": settings.sector, "connectors": settings.connectors}
        )
