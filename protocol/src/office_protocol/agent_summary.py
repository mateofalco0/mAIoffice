from typing import Annotated

from pydantic import Field

from office_protocol.connector_app import ConnectorApp
from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage
from office_protocol.sector_slot import SectorSlot


# Not a message by itself: it is the part of agents_listed and agent_created that describes one
# agent, and it shares the message configuration (frozen, strict, defaults required).
class AgentSummary(OfficeMessage):
    name: NonEmptyText
    description: NonEmptyText
    # An agent that was never placed in a room works in the first one.
    sector: SectorSlot = 0
    # The definition the agent was made from, so it can be taught again. An agent written by hand
    # may not say all of it, and then these stay empty.
    model: str = ""
    tools: tuple[str, ...] = ()
    instructions: str = ""
    max_turns: Annotated[int, Field(ge=1)] | None = None
    connectors: tuple[ConnectorApp, ...] = ()
