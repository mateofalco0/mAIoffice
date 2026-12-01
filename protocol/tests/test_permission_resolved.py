import pytest
from pydantic import ValidationError

from office_protocol.permission_outcome import PermissionOutcome
from office_protocol.permission_resolved import PermissionResolved


def test_says_how_a_permission_request_ended() -> None:
    message = PermissionResolved(request_id="r-1", outcome=PermissionOutcome.TIMED_OUT)

    assert message.type == "permission_resolved"
    assert message.outcome == "timed_out"


def test_the_outcomes_are_the_wire_names() -> None:
    assert [outcome.value for outcome in PermissionOutcome] == ["allowed", "denied", "timed_out"]


def test_rejects_an_unknown_outcome() -> None:
    with pytest.raises(ValidationError):
        PermissionResolved.model_validate({"request_id": "r-1", "outcome": "maybe"})


def test_rejects_a_blank_request_id() -> None:
    with pytest.raises(ValidationError):
        PermissionResolved(request_id=" ", outcome=PermissionOutcome.ALLOWED)
