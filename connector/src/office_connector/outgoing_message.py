from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_dismissal_failed import AgentDismissalFailed
from office_protocol.agent_dismissed import AgentDismissed
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_update_failed import AgentUpdateFailed
from office_protocol.agent_updated import AgentUpdated
from office_protocol.agent_usage_reported import AgentUsageReported
from office_protocol.agents_listed import AgentsListed
from office_protocol.conversation_reset import ConversationReset
from office_protocol.permission_requested import PermissionRequested
from office_protocol.permission_resolved import PermissionResolved
from office_protocol.sectors_listed import SectorsListed

# What the connector sends to the server: the state of the agents and what they say.
OutgoingMessage = (
    AgentStatusChanged
    | AgentReplied
    | AgentsListed
    | AgentCreated
    | AgentCreationFailed
    | AgentDismissed
    | AgentDismissalFailed
    | AgentUpdated
    | AgentUpdateFailed
    | ConversationReset
    | SectorsListed
    | AgentUsageReported
    | PermissionRequested
    | PermissionResolved
)
