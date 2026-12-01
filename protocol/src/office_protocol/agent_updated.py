from typing import Literal

from office_protocol.agent_summary import AgentSummary
from office_protocol.office_message import OfficeMessage


class AgentUpdated(OfficeMessage):
    type: Literal["agent_updated"] = "agent_updated"
    agent: AgentSummary
