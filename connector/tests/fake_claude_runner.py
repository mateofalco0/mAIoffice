import asyncio
from collections.abc import AsyncIterator

from office_connector.claude_events.claude_event import ClaudeEvent


class FakeClaudeRunner:
    def __init__(self, events: list[ClaudeEvent] | None = None, *, keep_open: bool = False) -> None:
        self._events = events or []
        self._keep_open = keep_open
        self.sent: list[str] = []
        self.closed = False

    async def send(self, text: str) -> None:
        self.sent.append(text)

    async def events(self) -> AsyncIterator[ClaudeEvent]:
        for event in self._events:
            yield event
        if self._keep_open:
            await asyncio.Event().wait()

    async def close(self) -> int:
        self.closed = True
        return 0
