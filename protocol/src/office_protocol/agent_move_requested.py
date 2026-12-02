from typing import Literal

from pydantic import field_validator

from office_protocol.agent_definition import AgentName
from office_protocol.office_message import OfficeMessage
from office_protocol.orchestrator import ORCHESTRATOR_NAME
from office_protocol.sector_slot import SectorSlot


class AgentMoveRequested(OfficeMessage):
    """Moves an agent to another room and changes nothing else about it."""

    type: Literal["agent_move_requested"] = "agent_move_requested"
    name: AgentName
    sector: SectorSlot

    @field_validator("name")
    @classmethod
    def _name_is_not_the_orchestrator(cls, name: str) -> str:
        if name == ORCHESTRATOR_NAME:
            raise ValueError(f"{ORCHESTRATOR_NAME!r} is reserved for the orchestrator")
        return name
