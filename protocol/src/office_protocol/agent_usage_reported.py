from typing import Annotated, Literal

from pydantic import Field

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class AgentUsageReported(OfficeMessage):
    type: Literal["agent_usage_reported"] = "agent_usage_reported"
    agent_id: NonEmptyText
    # What Claude Code has charged this agent's session so far, not just its latest turn.
    total_cost_usd: Annotated[float, Field(ge=0)]
    turns: Annotated[int, Field(ge=0)]
    # How much of the context window the conversation fills now, and how big the window is.
    # A window of 0 means it is not known yet.
    context_tokens: Annotated[int, Field(ge=0)] = 0
    context_window: Annotated[int, Field(ge=0)] = 0
