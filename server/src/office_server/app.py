from fastapi import FastAPI, WebSocket
from office_protocol.session_opened import SessionOpened
from pydantic import ValidationError

from office_server.forbidden_message_error import ForbiddenMessageError
from office_server.pairing_registry import PairingRegistry
from office_server.relay import Relay
from office_server.side import Side
from office_server.unknown_pairing_code_error import UnknownPairingCodeError

# 1008 is the standard "policy violation" code; 4404 is ours, in the range apps may define.
INVALID_MESSAGE_CLOSE_CODE = 1008
UNKNOWN_SESSION_CLOSE_CODE = 4404


def create_app() -> FastAPI:
    registry = PairingRegistry()
    relay = Relay(registry)
    app = FastAPI()

    @app.websocket("/ws/connector")
    async def connector_socket(websocket: WebSocket) -> None:
        await websocket.accept()
        code = registry.open_session(websocket)
        try:
            await websocket.send_text(SessionOpened(pairing_code=code).model_dump_json())
            await _pump(websocket, relay, code, Side.CONNECTOR)
        finally:
            registry.close_session(code)

    @app.websocket("/ws/browser/{code}")
    async def browser_socket(websocket: WebSocket, code: str) -> None:
        await websocket.accept()
        try:
            registry.attach_browser(code, websocket)
        except UnknownPairingCodeError:
            await websocket.close(code=UNKNOWN_SESSION_CLOSE_CODE)
            return
        try:
            await _pump(websocket, relay, code, Side.BROWSER)
        finally:
            registry.detach_browser(code, websocket)

    return app


async def _pump(websocket: WebSocket, relay: Relay, code: str, side: Side) -> None:
    try:
        async for raw in websocket.iter_text():
            await relay.forward(code, side, raw)
    except (ValidationError, ForbiddenMessageError):
        await websocket.close(code=INVALID_MESSAGE_CLOSE_CODE)
