from dataclasses import dataclass

from office_protocol.connector_app import ConnectorApp


@dataclass(frozen=True)
class AgentSettings:
    """What Office knows about an agent that its Claude Code file cannot say."""

    sector: int
    # Connected apps cost context in every session, so an agent only gets the ones listed here.
    connectors: tuple[ConnectorApp, ...]


# An agent written by hand has no settings: it works in the first room and takes nothing extra.
DEFAULT_AGENT_SETTINGS = AgentSettings(sector=0, connectors=())
