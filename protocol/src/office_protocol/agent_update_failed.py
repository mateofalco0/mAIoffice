from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class AgentUpdateFailed(OfficeMessage):
    type: Literal["agent_update_failed"] = "agent_update_failed"
    name: NonEmptyText
    reason: NonEmptyText
