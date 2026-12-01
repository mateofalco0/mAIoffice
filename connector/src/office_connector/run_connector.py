import asyncio
import shutil
from contextlib import AbstractAsyncContextManager

from office_connector.agent_folder import AgentFolder
from office_connector.agent_settings import DEFAULT_AGENT_SETTINGS
from office_connector.approval_server import ApprovalServer
from office_connector.claude_process_factory import ClaudeProcessFactory
from office_connector.connector import Connector
from office_connector.console import Console
from office_connector.json_agent_settings import JsonAgentSettings
from office_connector.json_sector_names import JsonSectorNames
from office_connector.json_session_ledger import JsonSessionLedger
from office_connector.office_catalog import OfficeCatalog
from office_connector.permission_broker import PermissionBroker
from office_connector.server_link import ServerLink
from office_connector.session_pool import SessionPool
from office_connector.settings import Settings
from office_connector.stay_connected import Sleep, stay_connected
from office_connector.websocket_link import WebSocketLink

CONNECTOR_PATH = "/ws/connector"
SESSIONS_FILE = "sessions.json"
AGENTS_FILE = "agents.json"
SECTORS_FILE = "sectors.json"


async def real_sleep(seconds: float) -> None:
    await asyncio.sleep(seconds)


async def run(settings: Settings, console: Console, sleep: Sleep = real_sleep) -> None:
    # Sessions start Claude only when an agent gets a message, so a missing installation
    # is checked here, before anything is published.
    if shutil.which(settings.claude_path) is None:
        raise FileNotFoundError(settings.claude_path)
    approvals = ApprovalServer()
    agent_settings = JsonAgentSettings(settings.state_dir / AGENTS_FILE)
    sector_names = JsonSectorNames(settings.state_dir / SECTORS_FILE)
    ledger = JsonSessionLedger(settings.state_dir / SESSIONS_FILE, settings.workdir)
    factory = ClaudeProcessFactory(
        settings.claude_path,
        settings.workdir,
        settings.budget_usd,
        approvals,
        settings.orchestrator_mode,
        ledger,
        agent_settings,
    )
    pool = SessionPool(
        factory,
        lambda agent: (agent_settings.lookup(agent) or DEFAULT_AGENT_SETTINGS).fresh_each_task,
    )
    broker = PermissionBroker(pool, settings.permission_timeout_seconds)
    catalog = OfficeCatalog(AgentFolder(settings.agents_dir), agent_settings)
    # The sessions are built first and the approval server last: Claude needs its address,
    # and it needs the broker, which needs the pool.
    await approvals.start(broker)

    def make_connector(link: ServerLink) -> Connector:
        return Connector(link, pool, console, catalog, broker, sector_names)

    def open_link() -> AbstractAsyncContextManager[ServerLink]:
        return WebSocketLink.connect(_url(settings.server_url), settings.connector_token)

    try:
        # The sessions outlive any one connection, so a reconnected server finds them as they were.
        await stay_connected(open_link, make_connector, console, sleep)
    finally:
        try:
            await pool.close()
        finally:
            await approvals.stop()


def _url(server_url: str) -> str:
    return f"{server_url.rstrip('/')}{CONNECTOR_PATH}"
