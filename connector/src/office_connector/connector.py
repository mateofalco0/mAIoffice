import asyncio
import contextlib

from office_protocol.message import parse_message
from office_protocol.orchestrator import ORCHESTRATOR_NAME
from office_protocol.session_opened import SessionOpened
from pydantic import ValidationError

from office_connector.agent_catalog import AgentCatalog
from office_connector.claude_runner import ClaudeRunner
from office_connector.console import Console
from office_connector.event_translator import EventTranslator
from office_connector.message_router import MessageRouter
from office_connector.outgoing_message import OutgoingMessage
from office_connector.server_link import ServerLink

UNREADABLE_MESSAGE_NOTICE = "Ignored a message from the server that it could not understand."


class Connector:
    def __init__(
        self, link: ServerLink, runner: ClaudeRunner, console: Console, catalog: AgentCatalog
    ) -> None:
        self._link = link
        self._runner = runner
        self._console = console
        self._translator = EventTranslator(ORCHESTRATOR_NAME)
        self._router = MessageRouter(runner, self._translator, catalog)

    async def run(self) -> None:
        pumps = [
            asyncio.create_task(self._pump_server()),
            asyncio.create_task(self._pump_claude()),
        ]
        finished, pending = await asyncio.wait(pumps, return_when=asyncio.FIRST_COMPLETED)
        # Either side going away ends the whole connector, so the other one is stopped.
        for pump in pending:
            pump.cancel()
        for pump in pending:
            with contextlib.suppress(asyncio.CancelledError):
                await pump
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
                code = message.pairing_code
                self._console.show(f"Pairing code: {code}")
                self._console.show(f"Open the Office web app with ?code={code}")
                continue
            await self._send_all(await self._router.handle(message))

    async def _pump_claude(self) -> None:
        async for event in self._runner.events():
            await self._send_all(self._translator.translate(event))

    async def _send_all(self, messages: list[OutgoingMessage]) -> None:
        for message in messages:
            await self._link.send(message.model_dump_json())
