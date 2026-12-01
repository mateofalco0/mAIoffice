import asyncio
from dataclasses import dataclass

from office_connector.claude_runner import ClaudeRunner
from office_connector.event_translator import EventTranslator


@dataclass(frozen=True)
class AgentSession:
    runner: ClaudeRunner
    translator: EventTranslator
    pump: asyncio.Task[None]
