import asyncio

from office_protocol.message import parse_message
from office_protocol.session_opened import SessionOpened
from pydantic import ValidationError

from office_connector.agent_catalog import AgentCatalog
from office_connector.agent_sessions import AgentSessions
from office_connector.console import Console
from office_connector.message_router import MessageRouter
from office_connector.outgoing_message import OutgoingMessage
from office_connector.permission_answers import PermissionAnswers
from office_connector.sector_names import SectorNames
from office_connector.server_link import ServerLink

UNREADABLE_MESSAGE_NOTICE = "Ignored a message from the server that it could not understand."


class Connector:
    def __init__(
        self,
        link: ServerLink,
        sessions: AgentSessions,
        console: Console,
        catalog: AgentCatalog,
        permissions: PermissionAnswers,
        sector_names: SectorNames,
    ) -> None:
        self._link = link
        self._sessions = sessions
        self._console = console
        self._router = MessageRouter(sessions, catalog, permissions, sector_names)

    async def run(self) -> None:
        pumps = [
            asyncio.create_task(self._pump_server()),
            asyncio.create_task(self._pump_sessions()),
        ]
        try:
            finished, _ = await asyncio.wait(pumps, return_when=asyncio.FIRST_COMPLETED)
        finally:
            # Either half ending, or the whole connector being cancelled, stops the other one,
            # so nothing is left running with nobody to hear how it ends.
            for pump in pumps:
                pump.cancel()
            await asyncio.gather(*pumps, return_exceptions=True)
        for pump in finished:
            pump.result()

    async def _pump_server(self) -> None:
        async for raw in self._link.messages():
            try:
                message = parse_message(raw)
            except ValidationError:
                self._console.show(UNREADABLE_MESSAGE_NOTICE)
                continue
            if isinstance(message, SessionOpened):
                self._console.show(f"Connected as {message.account}.")
                # A server that just took us in may have missed changes made while it was away.
                await self._send_all(self._sessions.snapshot())
                continue
            await self._send_all(await self._router.handle(message))

    async def _pump_sessions(self) -> None:
        async for message in self._sessions.outgoing():
            await self._send_all([message])

    async def _send_all(self, messages: list[OutgoingMessage]) -> None:
        for message in messages:
            await self._link.send(message.model_dump_json())
