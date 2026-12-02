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
        self._agent_with_a_desk_in(request.name, request.sector)
        summary = self._folder.update(request)
        self._settings.remember(
            request.name, AgentSettings(sector=request.sector, connectors=request.connectors)
        )
        return summary.model_copy(
            update={"sector": request.sector, "connectors": request.connectors}
        )

    def move(self, name: str, sector: int) -> AgentSummary:
        # Only the room changes, so the agent's file is left exactly as it is.
        agent = self._agent_with_a_desk_in(name, sector)
        self._settings.remember(name, AgentSettings(sector=sector, connectors=agent.connectors))
        return agent.model_copy(update={"sector": sector})

    def dismiss(self, name: str) -> None:
        self._folder.dismiss(name)
        self._settings.forget(name)

    def _agent_with_a_desk_in(self, name: str, sector: int) -> AgentSummary:
        """The agent of that name, as long as there is a desk for it in the sector."""
        agents = self.list_agents()
        agent = next((a for a in agents if a.name == name), None)
        if agent is None:
            raise AgentNotFoundError(name)
        # The agent's own desk is free for it, so staying in its room is always allowed.
        others = [a for a in agents if a.sector == sector and a.name != name]
        if len(others) >= MAX_AGENTS_PER_SECTOR:
            raise SectorFullError(sector)
        return agent

    def _placed(self, agent: AgentSummary) -> AgentSummary:
        settings = self._settings.lookup(agent.name) or DEFAULT_AGENT_SETTINGS
        return agent.model_copy(
            update={"sector": settings.sector, "connectors": settings.connectors}
        )
