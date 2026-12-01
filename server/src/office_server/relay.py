from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_usage_reported import AgentUsageReported
from office_protocol.agents_list_requested import AgentsListRequested
from office_protocol.agents_listed import AgentsListed
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.message import parse_message
from office_protocol.permission_answered import PermissionAnswered
from office_protocol.permission_requested import PermissionRequested
from pydantic import BaseModel

from office_server.forbidden_message_error import ForbiddenMessageError
from office_server.pairing_registry import PairingRegistry
from office_server.side import Side

# The server alone sends session_opened, so neither side is allowed to.
_ALLOWED_FROM: dict[Side, tuple[type[BaseModel], ...]] = {
    Side.BROWSER: (ChatMessageSent, AgentCreateRequested, AgentsListRequested, PermissionAnswered),
    Side.CONNECTOR: (
        AgentStatusChanged,
        AgentReplied,
        AgentsListed,
        AgentCreated,
        AgentCreationFailed,
        PermissionRequested,
        AgentUsageReported,
    ),
}


class Relay:
    def __init__(self, registry: PairingRegistry) -> None:
        self._registry = registry

    async def forward(self, code: str, sender: Side, raw: str) -> None:
        message = parse_message(raw)
        if not isinstance(message, _ALLOWED_FROM[sender]):
            raise ForbiddenMessageError(f"{sender} may not send {message.type}")
        receiver = self._registry.counterpart(code, sender)
        # Nobody on the other end yet is a normal moment, not an error: the message is dropped.
        if receiver is not None:
            await receiver.send_text(message.model_dump_json())
