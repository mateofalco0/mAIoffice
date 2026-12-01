from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary

from office_connector.agent_folder import AgentFolder
from office_connector.agent_settings import DEFAULT_AGENT_SETTINGS, AgentSettings
from office_connector.agent_settings_store import AgentSettingsStore
from office_connector.sector_full_error import SectorFullError

# Each room is drawn with this many desks.
MAX_AGENTS_PER_SECTOR = 4


class OfficeCatalog:
    """The agents in their folder, placed in the office's rooms."""

    def __init__(self, folder: AgentFolder, settings: AgentSettingsStore) -> None:
        self._folder = folder
        self._settings = settings

    def list_agents(self) -> list[AgentSummary]:
        return [
            agent.model_copy(update={"sector": self._settings_of(agent.name).sector})
            for agent in self._folder.list_agents()
        ]

    def create(self, request: AgentCreateRequested) -> AgentSummary:
        in_that_room = [agent for agent in self.list_agents() if agent.sector == request.sector]
        if len(in_that_room) >= MAX_AGENTS_PER_SECTOR:
            raise SectorFullError(request.sector)
        summary = self._folder.create(request)
        self._settings.remember(
            request.name,
            AgentSettings(
                sector=request.sector,
                connectors=request.connectors,
                fresh_each_task=request.fresh_each_task,
            ),
        )
        return summary.model_copy(update={"sector": request.sector})

    def dismiss(self, name: str) -> None:
        self._folder.dismiss(name)
        self._settings.forget(name)

    def _settings_of(self, name: str) -> AgentSettings:
        return self._settings.lookup(name) or DEFAULT_AGENT_SETTINGS
