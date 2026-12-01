from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class AgentDismissalFailed(OfficeMessage):
    type: Literal["agent_dismissal_failed"] = "agent_dismissal_failed"
    name: NonEmptyText
    reason: NonEmptyText
