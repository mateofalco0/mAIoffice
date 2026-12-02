from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_dismiss_requested import AgentDismissRequested
from office_protocol.agent_dismissal_failed import AgentDismissalFailed
from office_protocol.agent_dismissed import AgentDismissed
from office_protocol.agent_move_requested import AgentMoveRequested
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_update_failed import AgentUpdateFailed
from office_protocol.agent_update_requested import AgentUpdateRequested
from office_protocol.agent_updated import AgentUpdated
from office_protocol.agent_usage_reported import AgentUsageReported
from office_protocol.agents_list_requested import AgentsListRequested
from office_protocol.agents_listed import AgentsListed
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.conversation_reset import ConversationReset
from office_protocol.conversation_reset_requested import ConversationResetRequested
from office_protocol.message import parse_message
from office_protocol.office_message import OfficeMessage
from office_protocol.permission_answered import PermissionAnswered
from office_protocol.permission_requested import PermissionRequested
from office_protocol.permission_resolved import PermissionResolved
from office_protocol.sector_rename_requested import SectorRenameRequested
from office_protocol.sectors_listed import SectorsListed
from pydantic import BaseModel

from office_server.account_sessions import AccountSessions
from office_server.forbidden_message_error import ForbiddenMessageError
from office_server.side import Side

# The server alone sends session_opened, so neither side is allowed to.
_ALLOWED_FROM: dict[Side, tuple[type[BaseModel], ...]] = {
    Side.BROWSER: (
        ChatMessageSent,
        AgentCreateRequested,
        AgentDismissRequested,
        AgentMoveRequested,
        AgentUpdateRequested,
        AgentsListRequested,
        ConversationResetRequested,
        PermissionAnswered,
        SectorRenameRequested,
    ),
    Side.CONNECTOR: (
        AgentStatusChanged,
        AgentReplied,
        AgentsListed,
        AgentCreated,
        AgentCreationFailed,
        AgentDismissed,
        AgentDismissalFailed,
        AgentUpdated,
        AgentUpdateFailed,
        ConversationReset,
        PermissionRequested,
        AgentUsageReported,
        PermissionResolved,
        SectorsListed,
    ),
}


class Relay:
    def __init__(self, registry: AccountSessions) -> None:
        self._registry = registry

    async def tell_browser(self, account_id: int, message: OfficeMessage) -> None:
        """Something only the server knows, such as whether the connector is there."""
        browser = self._registry.counterpart(account_id, Side.CONNECTOR)
        if browser is not None:
            await browser.send_text(message.model_dump_json())

    async def forward(self, account_id: int, sender: Side, raw: str) -> None:
        message = parse_message(raw)
        if not isinstance(message, _ALLOWED_FROM[sender]):
            raise ForbiddenMessageError(f"{sender} may not send {message.type}")
        receiver = self._registry.counterpart(account_id, sender)
        # Nobody on the other end yet is a normal moment, not an error: the message is dropped.
        if receiver is not None:
            await receiver.send_text(message.model_dump_json())
