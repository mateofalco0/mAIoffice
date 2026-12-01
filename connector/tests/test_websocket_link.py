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
            async with WebSocketLink.connect(f"ws://127.0.0.1:{port}/", "tok") as link:
                return [raw async for raw in link.messages()]

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == ["hello"]


def test_it_sends_text_to_the_server() -> None:
    received: list[str | bytes] = []

    async def handler(connection: ServerConnection) -> None:
        received.append(await connection.recv())

    async def scenario() -> None:
        async with serve(handler, "127.0.0.1", 0) as server:
            port = server.sockets[0].getsockname()[1]
            async with WebSocketLink.connect(f"ws://127.0.0.1:{port}/", "tok") as link:
                await link.send("ping")
                await asyncio.sleep(0.2)

    asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert received == ["ping"]


def test_an_unreachable_server_is_reported() -> None:
    async def scenario() -> None:
        async with WebSocketLink.connect("ws://127.0.0.1:1/", "tok"):
            pass

    with pytest.raises(OSError):
        asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))


def test_the_token_is_sent_in_a_header_and_not_in_the_address() -> None:
    seen: list[tuple[str | None, str]] = []

    async def handler(connection: ServerConnection) -> None:
        request = connection.request
        seen.append((request.headers.get("Authorization"), request.path) if request else (None, ""))

    async def scenario() -> None:
        async with serve(handler, "127.0.0.1", 0) as server:
            port = server.sockets[0].getsockname()[1]
            async with WebSocketLink.connect(f"ws://127.0.0.1:{port}/ws/connector", "secret"):
                await asyncio.sleep(0.2)

    asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert seen == [("Bearer secret", "/ws/connector")]
