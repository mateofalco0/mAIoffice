from pathlib import Path

from office_protocol.sector_slot import SECTOR_COUNT

from office_connector.agent_settings import AgentSettings
from office_connector.json_file import read_json_object, write_json_object

AGENTS_KEY = "agents"


class JsonAgentSettings:
    """Remembers where each agent works and what it takes with it, in a file beside the sessions."""

    def __init__(self, path: Path) -> None:
        self._path = path

    def lookup(self, name: str) -> AgentSettings | None:
        return self.everyone().get(name)

    def remember(self, name: str, settings: AgentSettings) -> None:
        agents = self.everyone()
        agents[name] = settings
        self._save(agents)

    def forget(self, name: str) -> None:
        agents = self.everyone()
        if agents.pop(name, None) is not None:
            self._save(agents)

    def everyone(self) -> dict[str, AgentSettings]:
        stored = read_json_object(self._path).get(AGENTS_KEY)
        if not isinstance(stored, dict):
            return {}
        parsed = {str(name): _parse(entry) for name, entry in stored.items()}
        return {name: settings for name, settings in parsed.items() if settings is not None}

    def _save(self, agents: dict[str, AgentSettings]) -> None:
        write_json_object(
            self._path,
            {
                AGENTS_KEY: {
                    name: {
                        "sector": settings.sector,
                        "connectors": settings.connectors,
                        "fresh_each_task": settings.fresh_each_task,
                    }
                    for name, settings in agents.items()
                }
            },
        )


def _parse(entry: object) -> AgentSettings | None:
    if not isinstance(entry, dict):
        return None
    sector = entry.get("sector")
    connectors = entry.get("connectors")
    fresh = entry.get("fresh_each_task")
    # A bool is an int in Python, but true is not a room.
    if isinstance(sector, bool) or not isinstance(sector, int) or not 0 <= sector < SECTOR_COUNT:
        return None
    if not isinstance(connectors, bool) or not isinstance(fresh, bool):
        return None
    return AgentSettings(sector=sector, connectors=connectors, fresh_each_task=fresh)
