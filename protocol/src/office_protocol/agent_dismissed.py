from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class AgentDismissed(OfficeMessage):
    type: Literal["agent_dismissed"] = "agent_dismissed"
    name: NonEmptyText
