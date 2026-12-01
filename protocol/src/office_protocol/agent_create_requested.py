from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints

from office_protocol.non_empty_text import NonEmptyText

# The name becomes the agent's file name, so it stays to lowercase words joined by hyphens.
AGENT_NAME_PATTERN = r"^[a-z0-9]+(-[a-z0-9]+)*$"
AgentName = Annotated[str, StringConstraints(pattern=AGENT_NAME_PATTERN)]


class AgentCreateRequested(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    type: Literal["agent_create_requested"] = "agent_create_requested"
    name: AgentName
    description: NonEmptyText
    tools: tuple[NonEmptyText, ...] = ()
    model: NonEmptyText
    instructions: NonEmptyText
