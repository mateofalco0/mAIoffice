from typing import Protocol

from office_connector.outgoing_message import OutgoingMessage


class PermissionChannel(Protocol):
    async def publish(self, message: OutgoingMessage) -> None: ...

    async def actor_for(self, agent_id: str) -> str: ...

    async def set_waiting(self, agent_id: str, waiting: bool) -> None: ...
