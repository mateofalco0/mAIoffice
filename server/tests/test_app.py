import json

import pytest
from fastapi.testclient import TestClient
from office_protocol.session_opened import SessionOpened
from starlette.testclient import WebSocketTestSession
from starlette.websockets import WebSocketDisconnect

from office_server.app import (
    INVALID_MESSAGE_CLOSE_CODE,
    UNKNOWN_SESSION_CLOSE_CODE,
    create_app,
)

CHAT = json.dumps({"type": "chat_message_sent", "agent_id": "orchestrator", "text": "hi"})
REPLY = json.dumps({"type": "agent_replied", "agent_id": "chelo", "text": "done"})
STATUS = json.dumps({"type": "agent_status_changed", "agent_id": "builder", "status": "working"})


def _pairing_code(connector: WebSocketTestSession) -> str:
    notice = SessionOpened.model_validate_json(connector.receive_text())
    return notice.pairing_code


def _close_code_after_receiving(socket: WebSocketTestSession) -> int:
    with pytest.raises(WebSocketDisconnect) as closed:
        socket.receive_text()
    return closed.value.code


def test_the_connector_is_told_its_pairing_code() -> None:
    with TestClient(create_app()).websocket_connect("/ws/connector") as connector:
        assert _pairing_code(connector)


def test_messages_travel_both_ways_between_browser_and_connector() -> None:
    client = TestClient(create_app())
    with client.websocket_connect("/ws/connector") as connector:
        code = _pairing_code(connector)
        with client.websocket_connect(f"/ws/browser/{code}") as browser:
            browser.send_text(CHAT)
            assert json.loads(connector.receive_text())["text"] == "hi"

            connector.send_text(STATUS)
            assert json.loads(browser.receive_text())["status"] == "working"


def test_a_browser_with_an_unknown_code_is_turned_away() -> None:
    client = TestClient(create_app())
    with client.websocket_connect("/ws/browser/not-a-real-code") as browser:
        assert _close_code_after_receiving(browser) == UNKNOWN_SESSION_CLOSE_CODE


def test_a_message_that_is_not_valid_closes_the_connection() -> None:
    with TestClient(create_app()).websocket_connect("/ws/connector") as connector:
        _pairing_code(connector)
        connector.send_text("not json")
        assert _close_code_after_receiving(connector) == INVALID_MESSAGE_CLOSE_CODE


def test_a_browser_cannot_send_what_only_the_connector_may_send() -> None:
    client = TestClient(create_app())
    with client.websocket_connect("/ws/connector") as connector:
        code = _pairing_code(connector)
        with client.websocket_connect(f"/ws/browser/{code}") as browser:
            browser.send_text(STATUS)
            assert _close_code_after_receiving(browser) == INVALID_MESSAGE_CLOSE_CODE


def test_a_reloaded_browser_can_attach_again() -> None:
    client = TestClient(create_app())
    with client.websocket_connect("/ws/connector") as connector:
        code = _pairing_code(connector)
        with client.websocket_connect(f"/ws/browser/{code}"):
            pass
        with client.websocket_connect(f"/ws/browser/{code}") as browser:
            connector.send_text(STATUS)
            assert json.loads(browser.receive_text())["agent_id"] == "builder"


def test_the_code_stops_working_once_the_connector_leaves() -> None:
    client = TestClient(create_app())
    with client.websocket_connect("/ws/connector") as connector:
        code = _pairing_code(connector)

    with client.websocket_connect(f"/ws/browser/{code}") as browser:
        assert _close_code_after_receiving(browser) == UNKNOWN_SESSION_CLOSE_CODE


def test_a_reply_from_the_connector_shows_up_in_the_browser() -> None:
    client = TestClient(create_app())
    with client.websocket_connect("/ws/connector") as connector:
        code = _pairing_code(connector)
        with client.websocket_connect(f"/ws/browser/{code}") as browser:
            connector.send_text(REPLY)
            assert json.loads(browser.receive_text())["text"] == "done"
