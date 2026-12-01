from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from office_server.app import create_app
from office_server.server_settings import ServerSettings


def _client(tmp_path: Path) -> TestClient:
    web = tmp_path / "web"
    web.mkdir()
    (web / "index.html").write_text("<h1>the office</h1>", encoding="utf-8")
    (web / "app.js").write_text("console.log('office')", encoding="utf-8")
    settings = ServerSettings(tmp_path / "office.db", frozenset(), False, 14)
    return TestClient(create_app(settings, web_dir=web))


def test_the_page_is_served_from_the_same_address_as_the_server(tmp_path: Path) -> None:
    client = _client(tmp_path)

    assert "the office" in client.get("/").text
    assert "console.log" in client.get("/app.js").text


def test_a_file_that_is_not_there_is_not_found(tmp_path: Path) -> None:
    assert _client(tmp_path).get("/missing.js").status_code == 404


def test_serving_the_page_does_not_get_in_the_way_of_the_api(tmp_path: Path) -> None:
    assert _client(tmp_path).get("/api/me").status_code == 401


def test_the_connections_still_work_next_to_the_page(tmp_path: Path) -> None:
    with _client(tmp_path) as client, client.websocket_connect("/ws/connector") as socket:
        with pytest.raises(WebSocketDisconnect) as turned_away:
            socket.receive_text()

        assert turned_away.value.code == 4401
