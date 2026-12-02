from typing import Annotated

from pydantic import Field, TypeAdapter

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
from office_protocol.connector_status_changed import ConnectorStatusChanged
from office_protocol.conversation_reset import ConversationReset
from office_protocol.conversation_reset_requested import ConversationResetRequested
from office_protocol.permission_answered import PermissionAnswered
from office_protocol.permission_requested import PermissionRequested
from office_protocol.permission_resolved import PermissionResolved
from office_protocol.sector_rename_requested import SectorRenameRequested
from office_protocol.sectors_listed import SectorsListed
from office_protocol.session_opened import SessionOpened

Message = Annotated[
    AgentStatusChanged
    | AgentReplied
    | ChatMessageSent
    | AgentCreateRequested
    | AgentsListRequested
    | AgentsListed
    | AgentCreated
    | AgentCreationFailed
    | AgentDismissRequested
    | AgentDismissed
    | AgentDismissalFailed
    | AgentMoveRequested
    | AgentUpdateRequested
    | AgentUpdated
    | AgentUpdateFailed
    | ConversationResetRequested
    | ConversationReset
    | SectorRenameRequested
    | SectorsListed
    | PermissionRequested
    | PermissionAnswered
    | PermissionResolved
    | ConnectorStatusChanged
    | AgentUsageReported
    | SessionOpened,
    Field(discriminator="type"),
]

MESSAGE_ADAPTER: TypeAdapter[Message] = TypeAdapter(Message)


def parse_message(raw: str | bytes) -> Message:
    return MESSAGE_ADAPTER.validate_json(raw)
