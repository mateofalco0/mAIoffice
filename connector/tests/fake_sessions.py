import asyncio
from collections.abc import AsyncIterator

from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged

from office_connector.outgoing_message import OutgoingMessage


class FakeSessions:
    def __init__(
        self,
        outgoing: list[OutgoingMessage] | None = None,
        *,
        keep_open: bool = False,
        snapshot: list[OutgoingMessage] | None = None,
    ) -> None:
        self._outgoing = outgoing or []
        self._snapshot = snapshot or []
        self._keep_open = keep_open
        self.sent: list[tuple[str, str]] = []
        self.ended: list[str] = []

    async def send(self, agent_id: str, text: str) -> list[OutgoingMessage]:
        self.sent.append((agent_id, text))
        return [AgentStatusChanged(agent_id=agent_id, status=AgentStatus.WORKING)]

    async def end(self, agent_id: str) -> None:
        self.ended.append(agent_id)

    def snapshot(self) -> list[OutgoingMessage]:
        return list(self._snapshot)

    async def outgoing(self) -> AsyncIterator[OutgoingMessage]:
        for message in self._outgoing:
            yield message
        if self._keep_open:
            await asyncio.Event().wait()
