from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_usage_reported import AgentUsageReported
from office_protocol.agents_listed import AgentsListed

# What the connector sends to the server: the state of the agents and what they say.
OutgoingMessage = (
    AgentStatusChanged
    | AgentReplied
    | AgentsListed
    | AgentCreated
    | AgentCreationFailed
    | AgentUsageReported
)
