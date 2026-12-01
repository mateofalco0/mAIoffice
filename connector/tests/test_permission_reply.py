import json

from office_connector.permission_decision import PermissionDecision
from office_connector.permission_reply import render_permission_reply


def test_an_allowed_call_is_answered_with_allow_only() -> None:
    reply = json.loads(render_permission_reply(PermissionDecision(allowed=True)))

    assert reply == {"behavior": "allow"}


def test_a_denied_call_says_why() -> None:
    reply = json.loads(render_permission_reply(PermissionDecision(False, "Not today.")))

    assert reply == {"behavior": "deny", "message": "Not today."}


def test_a_denied_call_without_a_reason_still_has_a_message() -> None:
    reply = json.loads(render_permission_reply(PermissionDecision(allowed=False)))

    assert reply["behavior"] == "deny"
    assert reply["message"]
