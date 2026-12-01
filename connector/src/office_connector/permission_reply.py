import json

from office_connector.permission_decision import PermissionDecision

DEFAULT_DENIAL = "The request was denied."


def render_permission_reply(decision: PermissionDecision) -> str:
    """The one text block Claude Code reads from a permission prompt tool."""
    if decision.allowed:
        return json.dumps({"behavior": "allow"})
    return json.dumps({"behavior": "deny", "message": decision.message or DEFAULT_DENIAL})
