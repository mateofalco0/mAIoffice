from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_usage_reported import AgentUsageReported
from office_protocol.agents_listed import AgentsListed
from office_protocol.permission_requested import PermissionRequested
from office_protocol.permission_resolved import PermissionResolved

# What the connector sends to the server: the state of the agents and what they say.
OutgoingMessage = (
    AgentStatusChanged
    | AgentReplied
    | AgentsListed
    | AgentCreated
    | AgentCreationFailed
    | AgentUsageReported
    | PermissionRequested
    | PermissionResolved
)
