from dataclasses import dataclass


@dataclass(frozen=True)
class AgentSettings:
    """What Office knows about an agent that its Claude Code file cannot say."""

    sector: int
    # Connected apps such as Gmail and Drive cost context in every session, so they are opt-in.
    connectors: bool
    # Ends the conversation after each task, so the next one does not carry the last one's context.
    fresh_each_task: bool


# An agent written by hand has no settings: it works in the first room and takes nothing extra.
DEFAULT_AGENT_SETTINGS = AgentSettings(sector=0, connectors=False, fresh_each_task=False)
