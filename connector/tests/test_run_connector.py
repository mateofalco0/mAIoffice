import asyncio
from pathlib import Path

import pytest
from fake_console import FakeConsole
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.message import Message, parse_message
from office_protocol.session_opened import SessionOpened
from websockets.asyncio.server import ServerConnection, serve
from websockets.exceptions import ConnectionClosedError

from office_connector.run_connector import run
from office_connector.settings import Settings

FAKE_CLAUDE = Path(__file__).parent / "fake_claude.py"
TIMEOUT_SECONDS = 20


def test_a_whole_conversation_goes_through_the_connector(tmp_path: Path) -> None:
    received: list[Message] = []

    async def server_side(connection: ServerConnection) -> None:
        await connection.send(SessionOpened(pairing_code="abc").model_dump_json())
        await connection.send(ChatMessageSent(agent_id="chelo", text="hi").model_dump_json())
        async for raw in connection:
            received.append(parse_message(raw))
            if isinstance(received[-1], AgentReplied):
                await connection.close()

    async def scenario() -> FakeConsole:
        console = FakeConsole()
        async with serve(server_side, "127.0.0.1", 0) as server:
            port = server.sockets[0].getsockname()[1]
            settings = Settings(
                f"ws://127.0.0.1:{port}", tmp_path, str(FAKE_CLAUDE), tmp_path / "agents", 1.0
            )
            await run(settings, console)
        return console

    console = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert AgentStatusChanged(agent_id="chelo", status=AgentStatus.WORKING) in received
    assert AgentReplied(agent_id="chelo", text="echo: hi") in received
    assert any("abc" in line for line in console.lines)


def test_a_server_that_drops_the_connection_is_reported(tmp_path: Path) -> None:
    async def server_side(connection: ServerConnection) -> None:
        await connection.close(code=1011)

    async def scenario() -> None:
        async with serve(server_side, "127.0.0.1", 0) as server:
            port = server.sockets[0].getsockname()[1]
            settings = Settings(
                f"ws://127.0.0.1:{port}", tmp_path, str(FAKE_CLAUDE), tmp_path / "agents", 1.0
            )
            await run(settings, FakeConsole())

    with pytest.raises(ConnectionClosedError):
        asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))
