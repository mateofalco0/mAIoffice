import asyncio
import json

import uvicorn
from mcp.server.mcpserver import Context, MCPServer

from office_connector.approval_tool import AGENT_HEADER, SERVER_NAME, TOOL_NAME
from office_connector.local_port import LOCAL_HOST, find_free_port
from office_connector.permission_decider import PermissionDecider
from office_connector.permission_decision import PermissionDecision
from office_connector.permission_reply import render_permission_reply

STARTUP_TIMEOUT_SECONDS = 10.0
STARTUP_POLL_SECONDS = 0.05
UNKNOWN_AGENT_MESSAGE = "The request did not say which agent is asking, so it was denied."


class ApprovalServer:
    """The MCP server Claude Code asks, on this machine only, whenever it needs permission."""

    def __init__(self) -> None:
        self._decider: PermissionDecider | None = None
        self._port: int | None = None
        self._uvicorn: uvicorn.Server | None = None
        self._task: asyncio.Task[None] | None = None
        self._mcp = MCPServer(SERVER_NAME)
        # Claude Code needs one plain text block back, so no structured output is attached.
        self._mcp.tool(name=TOOL_NAME, structured_output=False)(self._approve)

    async def start(self, decider: PermissionDecider) -> None:
        self._decider = decider
        self._port = find_free_port()
        app = self._mcp.streamable_http_app(host=LOCAL_HOST)
        config = uvicorn.Config(app, host=LOCAL_HOST, port=self._port, log_level="warning")
        server = uvicorn.Server(config)
        task = asyncio.create_task(self._serve(server))
        self._uvicorn, self._task = server, task
        async with asyncio.timeout(STARTUP_TIMEOUT_SECONDS):
            while not server.started:
                if task.done():
                    task.result()
                await asyncio.sleep(STARTUP_POLL_SECONDS)

    async def stop(self) -> None:
        if self._uvicorn is not None and self._task is not None:
            self._uvicorn.should_exit = True
            await self._task

    def mcp_config_for(self, agent_id: str) -> str:
        if self._port is None:
            raise RuntimeError("The approval server has not been started.")
        server = {
            "type": "http",
            "url": f"http://{LOCAL_HOST}:{self._port}/mcp",
            "headers": {AGENT_HEADER: agent_id},
        }
        return json.dumps({"mcpServers": {SERVER_NAME: server}})

    @staticmethod
    async def _serve(server: uvicorn.Server) -> None:
        try:
            await server.serve()
        except SystemExit as error:
            # uvicorn exits the process when it cannot bind, and that would take the connector down.
            raise RuntimeError("The approval server could not start listening.") from error

    async def _approve(
        self,
        tool_name: str,
        input: dict[str, object],
        ctx: Context,
        # Claude Code sends the id of the call too; a decision does not need it.
        tool_use_id: str | None = None,
    ) -> str:
        assert self._decider is not None
        agent_id = ctx.headers.get(AGENT_HEADER.lower()) if ctx.headers else None
        if not agent_id:
            return render_permission_reply(PermissionDecision(False, UNKNOWN_AGENT_MESSAGE))
        return render_permission_reply(await self._decider.decide(agent_id, tool_name, input))
