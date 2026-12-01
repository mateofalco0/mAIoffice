import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from office_protocol.connector_status_changed import ConnectorStatusChanged
from office_protocol.session_opened import SessionOpened
from starlette.testclient import WebSocketTestSession
from starlette.websockets import WebSocketDisconnect

from office_server.app import (
    FORBIDDEN_ORIGIN_CLOSE_CODE,
    INVALID_MESSAGE_CLOSE_CODE,
    UNAUTHORIZED_CLOSE_CODE,
    create_app,
)
from office_server.server_settings import ServerSettings

ORIGIN = "http://127.0.0.1:5173"
PASSWORD = "correct horse battery"
CHAT = json.dumps({"type": "chat_message_sent", "agent_id": "chelo", "text": "hi"})
REPLY = json.dumps({"type": "agent_replied", "agent_id": "chelo", "text": "done"})
STATUS = json.dumps({"type": "agent_status_changed", "agent_id": "builder", "status": "working"})


class _Login:
    """What a signed-in person needs to open the two connections: a cookie and a token."""

    def __init__(self, email: str, cookie: str, connector_token: str) -> None:
        self.email = email
        self.browser_headers = {"Origin": ORIGIN, "Cookie": f"office_session={cookie}"}
        self.connector_headers = {"Authorization": f"Bearer {connector_token}"}


def _app(tmp_path: Path) -> TestClient:
    settings = ServerSettings(tmp_path / "office.db", frozenset({ORIGIN}), False, 14)
    return TestClient(create_app(settings))


def _register(client: TestClient, email: str) -> _Login:
    client.post("/api/register", json={"email": email, "password": PASSWORD})
    cookie = client.cookies["office_session"]
    token = client.post("/api/connector-token").json()["token"]
    client.cookies.clear()
    return _Login(email, cookie, token)


def _account(connector: WebSocketTestSession) -> str:
    return SessionOpened.model_validate_json(connector.receive_text()).account


def _connector_online(browser: WebSocketTestSession) -> bool:
    return ConnectorStatusChanged.model_validate_json(browser.receive_text()).online


def _close_code(socket: WebSocketTestSession) -> int:
    with pytest.raises(WebSocketDisconnect) as closed:
        socket.receive_text()
    return closed.value.code


def test_the_connector_is_told_which_account_it_joined(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")

        with client.websocket_connect("/ws/connector", headers=ana.connector_headers) as connector:
            assert _account(connector) == "ana@example.com"


@pytest.mark.parametrize(
    "headers", [{}, {"Authorization": "Bearer nope"}, {"Authorization": "Basic x"}]
)
def test_a_connector_without_a_valid_token_is_turned_away(
    tmp_path: Path, headers: dict[str, str]
) -> None:
    with (
        _app(tmp_path) as client,
        client.websocket_connect("/ws/connector", headers=headers) as connector,
    ):
        assert _close_code(connector) == UNAUTHORIZED_CLOSE_CODE


def test_a_session_cookie_is_not_accepted_as_a_connector_token(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")
        cookie = ana.browser_headers["Cookie"].split("=", 1)[1]

        with client.websocket_connect(
            "/ws/connector", headers={"Authorization": f"Bearer {cookie}"}
        ) as c:
            assert _close_code(c) == UNAUTHORIZED_CLOSE_CODE


@pytest.mark.parametrize("cookie", [None, "office_session=made-up"])
def test_a_browser_that_is_not_signed_in_is_turned_away(tmp_path: Path, cookie: str | None) -> None:
    headers = {"Origin": ORIGIN, **({"Cookie": cookie} if cookie else {})}
    with (
        _app(tmp_path) as client,
        client.websocket_connect("/ws/browser", headers=headers) as browser,
    ):
        assert _close_code(browser) == UNAUTHORIZED_CLOSE_CODE


def test_a_page_from_another_site_cannot_use_the_visitors_cookie(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")
        headers = {**ana.browser_headers, "Origin": "https://evil.example"}

        with client.websocket_connect("/ws/browser", headers=headers) as browser:
            assert _close_code(browser) == FORBIDDEN_ORIGIN_CLOSE_CODE


def test_a_client_that_is_not_a_browser_needs_no_origin(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")
        headers = {"Cookie": ana.browser_headers["Cookie"]}

        with client.websocket_connect("/ws/browser", headers=headers) as browser:
            assert not _connector_online(browser)


def test_messages_travel_both_ways_between_the_browser_and_the_connector(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")
        with (
            client.websocket_connect("/ws/connector", headers=ana.connector_headers) as connector,
            client.websocket_connect("/ws/browser", headers=ana.browser_headers) as browser,
        ):
            _account(connector)
            assert _connector_online(browser)
            browser.send_text(CHAT)
            assert json.loads(connector.receive_text())["text"] == "hi"

            connector.send_text(STATUS)
            assert json.loads(browser.receive_text())["status"] == "working"
            connector.send_text(REPLY)
            assert json.loads(browser.receive_text())["text"] == "done"


def test_nothing_crosses_from_one_account_to_another(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")
        ben = _register(client, "ben@example.com")
        with (
            client.websocket_connect(
                "/ws/connector", headers=ana.connector_headers
            ) as ana_connector,
            client.websocket_connect(
                "/ws/connector", headers=ben.connector_headers
            ) as ben_connector,
            client.websocket_connect("/ws/browser", headers=ana.browser_headers) as ana_browser,
            client.websocket_connect("/ws/browser", headers=ben.browser_headers) as ben_browser,
        ):
            _account(ana_connector)
            _account(ben_connector)
            _connector_online(ana_browser)
            _connector_online(ben_browser)

            ben_connector.send_text(STATUS)
            ana_connector.send_text(REPLY)

            assert json.loads(ben_browser.receive_text())["type"] == "agent_status_changed"
            assert json.loads(ana_browser.receive_text())["type"] == "agent_replied"


def test_a_browser_that_arrives_before_the_connector_is_told_it_is_away(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")

        with client.websocket_connect("/ws/browser", headers=ana.browser_headers) as browser:
            assert not _connector_online(browser)


def test_the_browser_is_told_when_the_connector_leaves_and_when_it_returns(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")
        with client.websocket_connect("/ws/browser", headers=ana.browser_headers) as browser:
            assert not _connector_online(browser)

            with client.websocket_connect("/ws/connector", headers=ana.connector_headers) as first:
                _account(first)
                assert _connector_online(browser)
            assert not _connector_online(browser)

            with client.websocket_connect("/ws/connector", headers=ana.connector_headers) as second:
                _account(second)
                assert _connector_online(browser)
                browser.send_text(CHAT)
                assert json.loads(second.receive_text())["text"] == "hi"


def test_an_old_connection_closing_does_not_make_the_new_one_look_offline(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")
        with (
            client.websocket_connect("/ws/browser", headers=ana.browser_headers) as browser,
            client.websocket_connect("/ws/connector", headers=ana.connector_headers) as old,
        ):
            _connector_online(browser)
            _account(old)
            _connector_online(browser)
            with client.websocket_connect("/ws/connector", headers=ana.connector_headers) as new:
                _account(new)
                assert _connector_online(browser)
                old.close()
                new.send_text(STATUS)
                assert json.loads(browser.receive_text())["type"] == "agent_status_changed"


def test_a_message_that_is_not_valid_closes_the_connection(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")
        with client.websocket_connect("/ws/connector", headers=ana.connector_headers) as connector:
            _account(connector)
            connector.send_text("not json")
            assert _close_code(connector) == INVALID_MESSAGE_CLOSE_CODE


def test_a_browser_cannot_send_what_only_the_connector_may_send(tmp_path: Path) -> None:
    with _app(tmp_path) as client:
        ana = _register(client, "ana@example.com")
        with client.websocket_connect("/ws/browser", headers=ana.browser_headers) as browser:
            _connector_online(browser)
            browser.send_text(STATUS)
            assert _close_code(browser) == INVALID_MESSAGE_CLOSE_CODE
