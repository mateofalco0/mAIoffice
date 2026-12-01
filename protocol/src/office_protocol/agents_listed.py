from typing import Literal

from office_protocol.agent_summary import AgentSummary
from office_protocol.office_message import OfficeMessage


class AgentsListed(OfficeMessage):
    type: Literal["agents_listed"] = "agents_listed"
    agents: tuple[AgentSummary, ...]
