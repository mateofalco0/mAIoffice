from typing import Literal

from office_protocol.agent_definition import AgentDefinition


class AgentUpdateRequested(AgentDefinition):
    # Rewrites the agent with this name, so the name itself is how it is found and never changes.
    type: Literal["agent_update_requested"] = "agent_update_requested"
