from typing import Literal

from pydantic import BaseModel, ConfigDict

from office_protocol.non_empty_text import NonEmptyText


class ChatMessageSent(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    type: Literal["chat_message_sent"] = "chat_message_sent"
    agent_id: NonEmptyText
    text: NonEmptyText
