import asyncio
from collections.abc import AsyncIterator


class FakeLink:
    def __init__(
        self, incoming: list[str], *, keep_open: bool = False, fail_on_send: bool = False
    ) -> None:
        self._incoming = incoming
        self._keep_open = keep_open
        self._fail_on_send = fail_on_send
        self.sent: list[str] = []

    async def messages(self) -> AsyncIterator[str]:
        for raw in self._incoming:
            yield raw
        if self._keep_open:
            await asyncio.Event().wait()

    async def send(self, text: str) -> None:
        if self._fail_on_send:
            raise RuntimeError("the link is broken")
        self.sent.append(text)
