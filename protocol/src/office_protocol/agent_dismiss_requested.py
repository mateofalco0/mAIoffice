from typing import Literal

from pydantic import field_validator

from office_protocol.agent_create_requested import AgentName
from office_protocol.office_message import OfficeMessage
from office_protocol.orchestrator import ORCHESTRATOR_NAME


class AgentDismissRequested(OfficeMessage):
    type: Literal["agent_dismiss_requested"] = "agent_dismiss_requested"
    # The name is checked as strictly as when creating, because it is matched against files.
    name: AgentName

    @field_validator("name")
    @classmethod
    def _name_is_not_the_orchestrator(cls, name: str) -> str:
        if name == ORCHESTRATOR_NAME:
            raise ValueError(f"{ORCHESTRATOR_NAME!r} is reserved for the orchestrator")
        return name
