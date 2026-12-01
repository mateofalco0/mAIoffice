from typing import Annotated

from pydantic import Field, TypeAdapter

from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.session_opened import SessionOpened

Message = Annotated[
    AgentStatusChanged | AgentReplied | ChatMessageSent | AgentCreateRequested | SessionOpened,
    Field(discriminator="type"),
]

MESSAGE_ADAPTER: TypeAdapter[Message] = TypeAdapter(Message)


def parse_message(raw: str | bytes) -> Message:
    return MESSAGE_ADAPTER.validate_json(raw)
