from collections.abc import AsyncIterator
from typing import Protocol

from office_connector.claude_events.claude_event import ClaudeEvent


class ClaudeRunner(Protocol):
    async def send(self, text: str) -> None: ...

    def events(self) -> AsyncIterator[ClaudeEvent]: ...

    async def close(self) -> int: ...
