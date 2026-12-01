from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class ConversationResetRequested(OfficeMessage):
    type: Literal["conversation_reset_requested"] = "conversation_reset_requested"
    agent_id: NonEmptyText
