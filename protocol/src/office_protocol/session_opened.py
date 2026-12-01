from typing import Literal

from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


class SessionOpened(OfficeMessage):
    type: Literal["session_opened"] = "session_opened"
    # The account the connector joined, so it can tell its user who it is working for.
    account: NonEmptyText
