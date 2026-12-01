from typing import Annotated, Literal

from pydantic import Field, StringConstraints, field_validator

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage
from office_protocol.orchestrator import ORCHESTRATOR_NAME

# The name becomes the agent's file name, so it stays to lowercase words joined by hyphens.
AGENT_NAME_PATTERN = r"^[a-z0-9]+(-[a-z0-9]+)*$"
AgentName = Annotated[str, StringConstraints(pattern=AGENT_NAME_PATTERN)]


class AgentCreateRequested(OfficeMessage):
    type: Literal["agent_create_requested"] = "agent_create_requested"
    name: AgentName
    description: NonEmptyText
    tools: tuple[NonEmptyText, ...] = ()
    model: NonEmptyText
    instructions: NonEmptyText
    # Stops the agent after this many agentic turns, so one task cannot run away with the bill.
    max_turns: Annotated[int, Field(ge=1)] | None = None

    @field_validator("name")
    @classmethod
    def _name_is_not_the_orchestrator(cls, name: str) -> str:
        if name == ORCHESTRATOR_NAME:
            raise ValueError(f"{ORCHESTRATOR_NAME!r} is reserved for the orchestrator")
        return name
