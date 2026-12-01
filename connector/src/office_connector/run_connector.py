import shutil

from office_connector.agent_folder import AgentFolder
from office_connector.claude_process_factory import ClaudeProcessFactory
from office_connector.connector import Connector
from office_connector.console import Console
from office_connector.session_pool import SessionPool
from office_connector.settings import Settings
from office_connector.websocket_link import WebSocketLink

CONNECTOR_PATH = "/ws/connector"


async def run(settings: Settings, console: Console) -> None:
    # Sessions start Claude only when an agent gets a message, so a missing installation
    # is checked here, before anything is published.
    if shutil.which(settings.claude_path) is None:
        raise FileNotFoundError(settings.claude_path)
    factory = ClaudeProcessFactory(settings.claude_path, settings.workdir, settings.budget_usd)
    pool = SessionPool(factory)
    try:
        url = f"{settings.server_url.rstrip('/')}{CONNECTOR_PATH}"
        async with WebSocketLink.connect(url) as link:
            await Connector(link, pool, console, AgentFolder(settings.agents_dir)).run()
    finally:
        await pool.close()
