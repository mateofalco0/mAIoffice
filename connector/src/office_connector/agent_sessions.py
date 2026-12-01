from collections.abc import AsyncIterator
from typing import Protocol

from office_connector.outgoing_message import OutgoingMessage


class AgentSessions(Protocol):
    async def send(self, agent_id: str, text: str) -> list[OutgoingMessage]: ...

    def snapshot(self) -> list[OutgoingMessage]: ...

    def outgoing(self) -> AsyncIterator[OutgoingMessage]: ...
