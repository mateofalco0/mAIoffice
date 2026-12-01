from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class ConversationReset(OfficeMessage):
    type: Literal["conversation_reset"] = "conversation_reset"
    agent_id: NonEmptyText
