from typing import Literal

from pydantic import BaseModel, ConfigDict

from office_protocol.non_empty_text import NonEmptyText


class SessionOpened(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    type: Literal["session_opened"] = "session_opened"
    pairing_code: NonEmptyText
