from typing import Literal

from pydantic import BaseModel, ConfigDict

from office_protocol.agent_status import AgentStatus
from office_protocol.non_empty_text import NonEmptyText


class AgentStatusChanged(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    type: Literal["agent_status_changed"] = "agent_status_changed"
    agent_id: NonEmptyText
    status: AgentStatus
