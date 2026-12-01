from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Self

from websockets.asyncio.client import ClientConnection
from websockets.asyncio.client import connect as open_websocket


class WebSocketLink:
    def __init__(self, connection: ClientConnection) -> None:
        self._connection = connection

    @classmethod
    @asynccontextmanager
    async def connect(cls, url: str, token: str) -> AsyncIterator[Self]:
        # The token goes in a header: an address ends up in logs, and a token must not.
        headers = {"Authorization": f"Bearer {token}"}
        async with open_websocket(url, additional_headers=headers) as connection:
            yield cls(connection)

    async def messages(self) -> AsyncIterator[str]:
        async for raw in self._connection:
            # The server only speaks text, so anything binary is not for this connector.
            if isinstance(raw, str):
                yield raw

    async def send(self, text: str) -> None:
        await self._connection.send(text)
