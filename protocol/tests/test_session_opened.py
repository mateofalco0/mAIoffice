import pytest
from pydantic import ValidationError

from office_protocol.session_opened import SessionOpened


def test_builds_with_the_message_type_filled_in() -> None:
    message = SessionOpened(account="ana@example.com")

    assert message.type == "session_opened"


def test_rejects_a_blank_account() -> None:
    with pytest.raises(ValidationError):
        SessionOpened(account="  ")
