from typing import Literal

from office_protocol.office_message import OfficeMessage


class AgentsListRequested(OfficeMessage):
    type: Literal["agents_list_requested"] = "agents_list_requested"
