import pytest
from pydantic import ValidationError

from office_protocol.agents_list_requested import AgentsListRequested


def test_builds_with_only_its_message_type() -> None:
    assert AgentsListRequested().type == "agents_list_requested"


def test_rejects_unexpected_fields() -> None:
    with pytest.raises(ValidationError):
        AgentsListRequested.model_validate({"filter": "all"})
