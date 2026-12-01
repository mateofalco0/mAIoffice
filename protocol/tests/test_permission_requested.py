import pytest
from pydantic import ValidationError

from office_protocol.permission_requested import PermissionRequested


def _fields() -> dict[str, str]:
    return {
        "request_id": "r-1",
        "agent_id": "builder",
        "tool_name": "Bash",
        "summary": "rm -rf build",
    }


def test_asks_to_allow_a_tool_with_a_readable_summary() -> None:
    message = PermissionRequested.model_validate(_fields())

    assert message.type == "permission_requested"
    assert message.tool_name == "Bash"


@pytest.mark.parametrize("field", ["request_id", "agent_id", "tool_name", "summary"])
def test_rejects_a_blank_field(field: str) -> None:
    with pytest.raises(ValidationError):
        PermissionRequested.model_validate({**_fields(), field: " "})
