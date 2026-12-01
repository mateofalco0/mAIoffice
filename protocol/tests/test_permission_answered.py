import pytest
from pydantic import ValidationError

from office_protocol.permission_answered import PermissionAnswered


def test_answers_a_request_by_its_id() -> None:
    message = PermissionAnswered(request_id="r-1", allowed=False)

    assert message.type == "permission_answered"
    assert message.allowed is False


def test_the_answer_must_be_explicit() -> None:
    with pytest.raises(ValidationError):
        PermissionAnswered.model_validate({"request_id": "r-1"})


def test_rejects_a_blank_request_id() -> None:
    with pytest.raises(ValidationError):
        PermissionAnswered(request_id=" ", allowed=True)
