from collections.abc import AsyncIterator
from typing import Protocol


class ServerLink(Protocol):
    def messages(self) -> AsyncIterator[str]: ...

    async def send(self, text: str) -> None: ...
