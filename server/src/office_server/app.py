import time
from collections.abc import Callable
from pathlib import Path

from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from office_protocol.connector_status_changed import ConnectorStatusChanged
from office_protocol.session_opened import SessionOpened
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool

from office_server.account import Account
from office_server.account_service import AccountService
from office_server.account_sessions import AccountSessions
from office_server.account_store import AccountStore
from office_server.auth_routes import SECONDS_PER_DAY, SESSION_COOKIE, build_auth_router
from office_server.browser_notice import notify_browser
from office_server.forbidden_message_error import ForbiddenMessageError
from office_server.local_access import LocalAccess
from office_server.local_routes import build_local_router
from office_server.password_hasher import PasswordHasher
from office_server.relay import Relay
from office_server.server_settings import ServerSettings
from office_server.side import Side

# 1008 is the standard "policy violation" code; the 44xx ones are ours, from the free range.
INVALID_MESSAGE_CLOSE_CODE = 1008
UNAUTHORIZED_CLOSE_CODE = 4401
FORBIDDEN_ORIGIN_CLOSE_CODE = 4403
BEARER = "bearer"


def create_app(
    settings: ServerSettings,
    now: Callable[[], float] = time.time,
    *,
    service: AccountService | None = None,
    local_access: LocalAccess | None = None,
    web_dir: Path | None = None,
) -> FastAPI:
    service = service or AccountService(
        AccountStore(settings.database_path),
        PasswordHasher(),
        now,
        session_seconds=settings.session_days * SECONDS_PER_DAY,
    )
    sessions = AccountSessions()
    relay = Relay(sessions)
    app = FastAPI()
    app.add_middleware(
        CORSMiddleware,
        allow_origins=sorted(settings.allowed_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    local_email = local_access.email if local_access is not None else None
    app.include_router(build_auth_router(service, settings, local_email))
    if local_access is not None:
        app.include_router(build_local_router(service, local_access, settings))

    @app.websocket("/ws/connector")
    async def connector_socket(websocket: WebSocket) -> None:
        await websocket.accept()
        token = _bearer_token(websocket)
        account = (
            await run_in_threadpool(service.account_for_connector_token, token) if token else None
        )
        if account is None:
            await websocket.close(code=UNAUTHORIZED_CLOSE_CODE)
            return
        sessions.connect_connector(account.id, websocket)
        try:
            await websocket.send_text(SessionOpened(account=account.email).model_dump_json())
            await notify_browser(relay, account.id, ConnectorStatusChanged(online=True))
            await _pump(websocket, relay, account.id, Side.CONNECTOR)
        finally:
            sessions.disconnect_connector(account.id, websocket)
            # A connection that was replaced by a newer one leaves the connector online.
            if not sessions.connector_online(account.id):
                await notify_browser(relay, account.id, ConnectorStatusChanged(online=False))

    @app.websocket("/ws/browser")
    async def browser_socket(websocket: WebSocket) -> None:
        await websocket.accept()
        origin = websocket.headers.get("origin")
        # Browsers always send their origin, so a page from another site is recognised here.
        if origin is not None and origin not in settings.allowed_origins:
            await websocket.close(code=FORBIDDEN_ORIGIN_CLOSE_CODE)
            return
        account = await _signed_in(service, websocket)
        if account is None:
            await websocket.close(code=UNAUTHORIZED_CLOSE_CODE)
            return
        sessions.attach_browser(account.id, websocket)
        try:
            online = sessions.connector_online(account.id)
            await notify_browser(relay, account.id, ConnectorStatusChanged(online=online))
            await _pump(websocket, relay, account.id, Side.BROWSER)
        finally:
            sessions.detach_browser(account.id, websocket)

    # Last, so the page answers everything that is not the API or a connection.
    if web_dir is not None:
        app.mount("/", StaticFiles(directory=web_dir, html=True), name="web")

    return app


def _bearer_token(websocket: WebSocket) -> str | None:
    scheme, _, token = websocket.headers.get("authorization", "").partition(" ")
    return token.strip() or None if scheme.lower() == BEARER else None


async def _signed_in(service: AccountService, websocket: WebSocket) -> Account | None:
    cookie = websocket.cookies.get(SESSION_COOKIE)
    return await run_in_threadpool(service.account_for_session, cookie) if cookie else None


async def _pump(websocket: WebSocket, relay: Relay, account_id: int, side: Side) -> None:
    try:
        async for raw in websocket.iter_text():
            await relay.forward(account_id, side, raw)
    except (ValidationError, ForbiddenMessageError):
        await websocket.close(code=INVALID_MESSAGE_CLOSE_CODE)
