import asyncio
import json
from collections.abc import AsyncIterator, Sequence
from pathlib import Path
from typing import Self

from office_connector.claude_events.claude_event import ClaudeEvent
from office_connector.claude_events.parse_claude_line import parse_claude_line

# Tool results can be long, and one stream-json event is one line.
STREAM_LIMIT_BYTES = 10 * 1024 * 1024
CLOSE_TIMEOUT_SECONDS = 5.0


class ClaudeProcess:
    def __init__(self, process: asyncio.subprocess.Process) -> None:
        assert process.stdin is not None and process.stdout is not None
        self._process = process
        self._stdin = process.stdin
        self._stdout = process.stdout

    @classmethod
    async def start(cls, command: Sequence[str], workdir: Path) -> Self:
        process = await asyncio.create_subprocess_exec(
            *command,
            cwd=workdir,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            limit=STREAM_LIMIT_BYTES,
        )
        return cls(process)

    async def send(self, text: str) -> None:
        message = {"type": "user", "message": {"role": "user", "content": text}}
        self._stdin.write((json.dumps(message) + "\n").encode("utf-8"))
        await self._stdin.drain()

    async def events(self) -> AsyncIterator[ClaudeEvent]:
        async for raw in self._stdout:
            for event in parse_claude_line(raw.decode("utf-8", errors="replace")):
                yield event

    async def close(self, timeout_seconds: float = CLOSE_TIMEOUT_SECONDS) -> int:
        self._stdin.close()
        try:
            return await asyncio.wait_for(self._process.wait(), timeout_seconds)
        except TimeoutError:
            self._process.terminate()
            return await self._process.wait()
