from typing import Literal

from office_protocol.agent_status import AgentStatus
from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class AgentStatusChanged(OfficeMessage):
    type: Literal["agent_status_changed"] = "agent_status_changed"
    agent_id: NonEmptyText
    status: AgentStatus
