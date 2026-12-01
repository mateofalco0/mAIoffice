import asyncio
import contextlib
import shutil
import signal
import time
from collections.abc import Callable

import uvicorn
from office_connector.cli import DEFAULT_PERMISSION_TIMEOUT_SECONDS
from office_connector.run_connector import run as run_connector
from office_connector.settings import Settings as ConnectorSettings
from office_server.account_service import AccountService
from office_server.account_store import AccountStore
from office_server.app import create_app
from office_server.local_access import LocalAccess
from office_server.password_hasher import PasswordHasher
from office_server.server_settings import ServerSettings
from office_server.tokens import new_token

from office_app.app_settings import AppSettings
from office_app.console import Console
from office_app.credentials_store import CredentialsStore
from office_app.local_credentials import LocalCredentials

HOST = "127.0.0.1"
LOCAL_EMAIL = "local@office.local"
DATABASE_FILE = "office.db"
CREDENTIALS_FILE = "local.json"
CONNECTOR_STATE_FOLDER = "connector"
SESSION_DAYS = 30
SECONDS_PER_DAY = 24 * 60 * 60
STARTUP_TIMEOUT_SECONDS = 15.0
STARTUP_POLL_SECONDS = 0.05


async def run_office(
    settings: AppSettings, console: Console, open_browser: Callable[[str], object]
) -> None:
    """Everything on this computer: the server, the page and the connector, in one process."""
    # Checked before anything starts, so a missing Claude Code fails at once and plainly.
    if shutil.which(settings.claude_path) is None:
        raise FileNotFoundError(settings.claude_path)
    settings.home.mkdir(parents=True, exist_ok=True)
    service = AccountService(
        AccountStore(settings.home / DATABASE_FILE),
        PasswordHasher(),
        time.time,
        session_seconds=SESSION_DAYS * SECONDS_PER_DAY,
    )
    credentials = _credentials(CredentialsStore(settings.home / CREDENTIALS_FILE), service)
    app = create_app(
        _server_settings(settings),
        service=service,
        local_access=LocalAccess(credentials.key, LOCAL_EMAIL),
        web_dir=settings.web_dir,
    )
    server = uvicorn.Server(uvicorn.Config(app, host=HOST, port=settings.port, log_level="warning"))
    server_task = asyncio.create_task(_serve(server, settings.port))
    connector_task: asyncio.Task[None] | None = None
    stop = asyncio.Event()
    stop_task = asyncio.create_task(stop.wait())
    caught = stop_on_signals(stop)
    try:
        await _until_started(server, server_task)
        link = f"http://{HOST}:{settings.port}/api/local-login?key={credentials.key}"
        console.show("Office is running. Open this link:")
        console.show(link)
        console.show("Press Ctrl+C to stop.")
        connector_task = asyncio.create_task(
            run_connector(_connector_settings(settings, credentials), console)
        )
        if settings.open_browser:
            open_browser(link)
        await until_one_ends(server_task, connector_task, stop_task)
    finally:
        loop = asyncio.get_running_loop()
        for caught_signal in caught:
            loop.remove_signal_handler(caught_signal)
        stop_task.cancel()
        server.should_exit = True
        if connector_task is not None:
            connector_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await connector_task
        with contextlib.suppress(asyncio.CancelledError):
            await server_task


def _credentials(store: CredentialsStore, service: AccountService) -> LocalCredentials:
    account = service.local_account(LOCAL_EMAIL)
    saved = store.load()
    if saved is not None and service.account_for_connector_token(saved.connector_token) == account:
        return saved
    # The link stays the same even when the database was lost, so a bookmark keeps working.
    key = saved.key if saved is not None else new_token()
    fresh = LocalCredentials(key, service.create_connector_token(account))
    store.save(fresh)
    return fresh


def _server_settings(settings: AppSettings) -> ServerSettings:
    origins = frozenset({f"http://{HOST}:{settings.port}", f"http://localhost:{settings.port}"})
    return ServerSettings(
        database_path=settings.home / DATABASE_FILE,
        allowed_origins=origins,
        secure_cookies=False,
        session_days=SESSION_DAYS,
    )


def _connector_settings(settings: AppSettings, credentials: LocalCredentials) -> ConnectorSettings:
    return ConnectorSettings(
        server_url=f"ws://{HOST}:{settings.port}",
        connector_token=credentials.connector_token,
        workdir=settings.workdir,
        claude_path=settings.claude_path,
        agents_dir=settings.agents_dir,
        budget_usd=settings.budget_usd,
        permission_timeout_seconds=DEFAULT_PERMISSION_TIMEOUT_SECONDS,
        orchestrator_mode=settings.orchestrator_mode,
        state_dir=settings.home / CONNECTOR_STATE_FOLDER,
    )


async def _serve(server: uvicorn.Server, port: int) -> None:
    try:
        await server.serve()
    except SystemExit as error:
        # uvicorn exits the process when it cannot listen, which would hide the reason.
        raise RuntimeError(
            f"Could not listen on port {port}. Is it already in use? Try --port with another one."
        ) from error


async def _until_started(server: uvicorn.Server, task: asyncio.Task[None]) -> None:
    async with asyncio.timeout(STARTUP_TIMEOUT_SECONDS):
        while not server.started:
            if task.done():
                task.result()
            await asyncio.sleep(STARTUP_POLL_SECONDS)


async def until_one_ends(*tasks: asyncio.Task[object]) -> None:
    finished, _ = await asyncio.wait(set(tasks), return_when=asyncio.FIRST_COMPLETED)
    for task in finished:
        task.result()


def stop_on_signals(stop: asyncio.Event) -> list[signal.Signals]:
    """Makes Ctrl+C and a plain kill mean "close everything in order", and says which it took."""
    loop = asyncio.get_running_loop()
    caught: list[signal.Signals] = []
    for stop_signal in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(stop_signal, stop.set)
        except NotImplementedError:
            # Some systems cannot do this, and there Python's own Ctrl+C handling still applies.
            continue
        caught.append(stop_signal)
    return caught
