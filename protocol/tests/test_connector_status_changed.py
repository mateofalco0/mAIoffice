import pytest
from pydantic import ValidationError

from office_protocol.connector_status_changed import ConnectorStatusChanged


def test_says_whether_the_connector_is_there() -> None:
    assert ConnectorStatusChanged(online=True).type == "connector_status_changed"
    assert ConnectorStatusChanged(online=False).online is False


def test_the_state_must_be_explicit() -> None:
    with pytest.raises(ValidationError):
        ConnectorStatusChanged.model_validate({})
