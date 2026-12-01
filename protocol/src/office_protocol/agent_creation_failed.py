from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class AgentCreationFailed(OfficeMessage):
    type: Literal["agent_creation_failed"] = "agent_creation_failed"
    name: NonEmptyText
    reason: NonEmptyText
