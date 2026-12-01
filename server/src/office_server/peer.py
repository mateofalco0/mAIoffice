from typing import Protocol


class Peer(Protocol):
    async def send_text(self, data: str) -> None: ...
