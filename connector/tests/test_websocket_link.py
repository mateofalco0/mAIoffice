import asyncio

import pytest
from websockets.asyncio.server import ServerConnection, serve

from office_connector.websocket_link import WebSocketLink

TIMEOUT_SECONDS = 10


def test_it_yields_the_text_the_server_sends_and_skips_binary() -> None:
    async def handler(connection: ServerConnection) -> None:
        await connection.send(b"binary")
        await connection.send("hello")

    async def scenario() -> list[str]:
        async with serve(handler, "127.0.0.1", 0) as server:
            port = server.sockets[0].getsockname()[1]
            async with WebSocketLink.connect(f"ws://127.0.0.1:{port}/") as link:
                return [raw async for raw in link.messages()]

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == ["hello"]


def test_it_sends_text_to_the_server() -> None:
    received: list[str | bytes] = []

    async def handler(connection: ServerConnection) -> None:
        received.append(await connection.recv())

    async def scenario() -> None:
        async with serve(handler, "127.0.0.1", 0) as server:
            port = server.sockets[0].getsockname()[1]
            async with WebSocketLink.connect(f"ws://127.0.0.1:{port}/") as link:
                await link.send("ping")
                await asyncio.sleep(0.2)

    asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert received == ["ping"]


def test_an_unreachable_server_is_reported() -> None:
    async def scenario() -> None:
        async with WebSocketLink.connect("ws://127.0.0.1:1/"):
            pass

    with pytest.raises(OSError):
        asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))
