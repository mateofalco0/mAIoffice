import pytest
from pydantic import TypeAdapter, ValidationError

from office_protocol.connector_app import CONNECTOR_APPS, ConnectorApp

APP = TypeAdapter(ConnectorApp)


def test_offers_gmail_drive_docs_and_sheets() -> None:
    assert CONNECTOR_APPS == ("gmail", "google-drive", "google-docs", "google-sheets")


@pytest.mark.parametrize("app", CONNECTOR_APPS)
def test_accepts_every_app_it_offers(app: str) -> None:
    assert APP.validate_python(app) == app


@pytest.mark.parametrize("app", ["slack", "Gmail", "", "google drive"])
def test_rejects_an_app_it_does_not_offer(app: str) -> None:
    with pytest.raises(ValidationError):
        APP.validate_python(app)
