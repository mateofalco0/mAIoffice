from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from office_server.main import create_app_from_environment


def test_the_server_starts_from_what_the_environment_says(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    database = tmp_path / "from-environment.db"
    monkeypatch.setenv("OFFICE_DATABASE_PATH", str(database))

    client = TestClient(create_app_from_environment())

    assert client.get("/api/me").status_code == 401
    assert database.exists()
