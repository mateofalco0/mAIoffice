from typing import Literal

from office_protocol.agent_definition import AgentDefinition


class AgentCreateRequested(AgentDefinition):
    type: Literal["agent_create_requested"] = "agent_create_requested"
