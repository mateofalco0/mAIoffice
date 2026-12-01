from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class PermissionRequested(OfficeMessage):
    type: Literal["permission_requested"] = "permission_requested"
    request_id: NonEmptyText
    agent_id: NonEmptyText
    tool_name: NonEmptyText
    summary: NonEmptyText
