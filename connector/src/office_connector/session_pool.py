import asyncio
import contextlib
from collections.abc import AsyncIterator

from office_connector.agent_session import AgentSession
from office_connector.claude_runner import ClaudeRunner
from office_connector.event_translator import EventTranslator
from office_connector.outgoing_message import OutgoingMessage
from office_connector.runner_factory import RunnerFactory


class SessionPool:
    """One Claude session per agent, opened when the agent first receives a message."""

    def __init__(self, factory: RunnerFactory) -> None:
        self._factory = factory
        self._sessions: dict[str, AgentSession] = {}
        self._outgoing: asyncio.Queue[OutgoingMessage] = asyncio.Queue()

    async def send(self, agent_id: str, text: str) -> list[OutgoingMessage]:
        session = self._sessions.get(agent_id) or await self._open(agent_id)
        started = session.translator.begin_turn()
        await session.runner.send(text)
        return started

    async def outgoing(self) -> AsyncIterator[OutgoingMessage]:
        while True:
            yield await self._outgoing.get()

    async def close(self) -> None:
        sessions = list(self._sessions.values())
        self._sessions.clear()
        for session in sessions:
            session.pump.cancel()
        for session in sessions:
            with contextlib.suppress(asyncio.CancelledError):
                await session.pump
            await session.runner.close()

    async def _open(self, agent_id: str) -> AgentSession:
        runner = await self._factory.start(agent_id)
        translator = EventTranslator(agent_id)
        pump = asyncio.create_task(self._pump(agent_id, runner, translator))
        session = AgentSession(runner, translator, pump)
        self._sessions[agent_id] = session
        return session

    async def _pump(self, agent_id: str, runner: ClaudeRunner, translator: EventTranslator) -> None:
        async for event in runner.events():
            for message in translator.translate(event):
                await self._outgoing.put(message)
        # The process is gone, so the session is forgotten and the next message starts a new one.
        self._sessions.pop(agent_id, None)
        await runner.close()
        for message in translator.end_session():
            await self._outgoing.put(message)
