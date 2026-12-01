import asyncio

from office_connector.outgoing_message import OutgoingMessage


class FakePermissionChannel:
    def __init__(self) -> None:
        self.published: list[OutgoingMessage] = []
        self.waiting: list[tuple[str, bool]] = []
        self.actors: dict[str, str] = {}
        self._announced = asyncio.Event()

    async def publish(self, message: OutgoingMessage) -> None:
        self.published.append(message)
        self._announced.set()

    async def set_waiting(self, agent_id: str, waiting: bool) -> None:
        self.waiting.append((agent_id, waiting))

    async def actor_for(self, agent_id: str) -> str:
        return self.actors.get(agent_id, agent_id)

    async def first_announcement(self) -> OutgoingMessage:
        await self._announced.wait()
        return self.published[0]
