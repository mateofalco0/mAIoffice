from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class ChatMessageSent(OfficeMessage):
    type: Literal["chat_message_sent"] = "chat_message_sent"
    agent_id: NonEmptyText
    text: NonEmptyText
