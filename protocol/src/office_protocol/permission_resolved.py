from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage
from office_protocol.permission_outcome import PermissionOutcome


class PermissionResolved(OfficeMessage):
    type: Literal["permission_resolved"] = "permission_resolved"
    request_id: NonEmptyText
    outcome: PermissionOutcome
