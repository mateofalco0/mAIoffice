from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class PermissionAnswered(OfficeMessage):
    type: Literal["permission_answered"] = "permission_answered"
    request_id: NonEmptyText
    allowed: bool
