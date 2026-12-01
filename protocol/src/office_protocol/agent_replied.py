from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class AgentReplied(OfficeMessage):
    type: Literal["agent_replied"] = "agent_replied"
    agent_id: NonEmptyText
    text: NonEmptyText
