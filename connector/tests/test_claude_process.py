import asyncio
import sys
from pathlib import Path

import pytest

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.claude_event import ClaudeEvent
from office_connector.claude_events.turn_finished import TurnFinished
from office_connector.claude_process import ClaudeProcess

FAKE_CLAUDE = Path(__file__).parent / "fake_claude.py"
COMMAND = [sys.executable, str(FAKE_CLAUDE)]
TIMEOUT_SECONDS = 20


async def _read(process: ClaudeProcess, count: int) -> list[ClaudeEvent]:
    events: list[ClaudeEvent] = []
    async for event in process.events():
        events.append(event)
        if len(events) == count:
            break
    return events


def test_it_sends_a_message_and_reads_the_answer(tmp_path: Path) -> None:
    async def scenario() -> list[ClaudeEvent]:
        process = await ClaudeProcess.start(COMMAND, tmp_path)
        try:
            await process.send("hello")
            return await _read(process, 2)
        finally:
            await process.close()

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == [
        AssistantText("echo: hello"),
        TurnFinished(is_error=False),
    ]


def test_one_process_keeps_answering_message_after_message(tmp_path: Path) -> None:
    async def scenario() -> list[ClaudeEvent]:
        process = await ClaudeProcess.start(COMMAND, tmp_path)
        try:
            await process.send("one")
            await _read(process, 2)
            await process.send("two")
            return await _read(process, 2)
        finally:
            await process.close()

    events = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert events[0] == AssistantText("echo: two")


def test_the_events_end_when_claude_exits(tmp_path: Path) -> None:
    async def scenario() -> list[ClaudeEvent]:
        process = await ClaudeProcess.start(COMMAND, tmp_path)
        await process.close()
        return [event async for event in process.events()]

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == []


def test_a_clean_exit_is_reported_as_zero(tmp_path: Path) -> None:
    async def scenario() -> int:
        process = await ClaudeProcess.start(COMMAND, tmp_path)
        return await process.close()

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == 0


def test_a_process_that_will_not_exit_is_terminated(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FAKE_CLAUDE_MODE", "stubborn")

    async def scenario() -> int:
        process = await ClaudeProcess.start(COMMAND, tmp_path)
        return await process.close(timeout_seconds=0.2)

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) != 0


def test_a_missing_executable_is_reported(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        asyncio.run(ClaudeProcess.start(["/no/such/claude"], tmp_path))
