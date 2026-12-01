from office_connector.agent_folder import AgentFolder
from office_connector.claude_command import build_claude_command
from office_connector.claude_process import ClaudeProcess
from office_connector.connector import Connector
from office_connector.console import Console
from office_connector.settings import Settings
from office_connector.websocket_link import WebSocketLink

CONNECTOR_PATH = "/ws/connector"


async def run(settings: Settings, console: Console) -> None:
    # Claude starts first so a missing installation fails before anything is published.
    runner = await ClaudeProcess.start(build_claude_command(settings.claude_path), settings.workdir)
    try:
        url = f"{settings.server_url.rstrip('/')}{CONNECTOR_PATH}"
        async with WebSocketLink.connect(url) as link:
            await Connector(link, runner, console, AgentFolder(settings.agents_dir)).run()
    finally:
        await runner.close()
