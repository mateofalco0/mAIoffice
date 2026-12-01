from typing import Literal

from office_protocol.agent_summary import AgentSummary
from office_protocol.office_message import OfficeMessage


class AgentCreated(OfficeMessage):
    type: Literal["agent_created"] = "agent_created"
    agent: AgentSummary
