import asyncio
import contextlib
from collections.abc import AsyncIterator, Callable

from office_connector.agent_session import AgentSession
from office_connector.claude_events.turn_finished import TurnFinished
from office_connector.claude_runner import ClaudeRunner
from office_connector.event_translator import EventTranslator
from office_connector.outgoing_message import OutgoingMessage
from office_connector.runner_factory import RunnerFactory


def _never_fresh(_agent_id: str) -> bool:
    return False


class SessionPool:
    """One Claude session per agent, opened when the agent first receives a message."""

    def __init__(
        self, factory: RunnerFactory, fresh_each_task: Callable[[str], bool] = _never_fresh
    ) -> None:
        self._factory = factory
        self._fresh_each_task = fresh_each_task
        self._sessions: dict[str, AgentSession] = {}
        self._outgoing: asyncio.Queue[OutgoingMessage] = asyncio.Queue()

    async def send(self, agent_id: str, text: str) -> list[OutgoingMessage]:
        session = self._sessions.get(agent_id) or await self._open(agent_id)
        started = session.translator.begin_turn()
        await session.runner.send(text)
        return started

    async def end(self, agent_id: str) -> None:
        session = self._sessions.pop(agent_id, None)
        if session is not None:
            session.pump.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await session.pump
            await session.runner.close()
        # Dismissed for good, so the conversation is not kept for a later agent of the same name.
        await self._factory.discard(agent_id)

    async def publish(self, message: OutgoingMessage) -> None:
        await self._outgoing.put(message)

    async def actor_for(self, agent_id: str) -> str:
        session = self._sessions.get(agent_id)
        delegate = session.translator.active_delegate() if session is not None else None
        return delegate or agent_id

    async def set_waiting(self, agent_id: str, waiting: bool) -> None:
        session = self._sessions.get(agent_id)
        # The session may have ended while the user was deciding, and then there is nothing to flip.
        if session is None:
            return
        changes = session.translator.wait_for_user() if waiting else session.translator.resume()
        for message in changes:
            await self._outgoing.put(message)

    def snapshot(self) -> list[OutgoingMessage]:
        return [
            message
            for session in self._sessions.values()
            for message in session.translator.snapshot()
        ]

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
        translator = EventTranslator(agent_id, fresh_each_task=self._fresh_each_task(agent_id))
        pump = asyncio.create_task(self._pump(agent_id, runner, translator))
        session = AgentSession(runner, translator, pump)
        self._sessions[agent_id] = session
        return session

    async def _pump(self, agent_id: str, runner: ClaudeRunner, translator: EventTranslator) -> None:
        finished_a_turn = False
        ended_on_purpose = False
        async for event in runner.events():
            if isinstance(event, TurnFinished) and not event.is_error:
                finished_a_turn = True
            for message in translator.translate(event):
                await self._outgoing.put(message)
            if (
                isinstance(event, TurnFinished)
                and not event.is_error
                and self._fresh_each_task(agent_id)
            ):
                # The task is done and its answer is out, so the next one starts from nothing. The
                # session is forgotten first, so a message sent right now opens a new one.
                ended_on_purpose = True
                self._sessions.pop(agent_id, None)
                await self._factory.discard(agent_id)
                await runner.close()
        # The process is gone, so the session is forgotten and the next message starts a new one.
        self._sessions.pop(agent_id, None)
        await runner.close()
        # A conversation that never got going cannot be resumed, so it is not remembered.
        if not ended_on_purpose and not finished_a_turn:
            await self._factory.discard(agent_id)
        for message in translator.end_session(announce=not ended_on_purpose):
            await self._outgoing.put(message)
