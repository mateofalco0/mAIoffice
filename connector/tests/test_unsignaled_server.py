import asyncio
import signal

from starlette.types import Receive, Scope, Send

from office_connector.local_port import LOCAL_HOST, find_free_port
from office_connector.unsignaled_server import unsignaled_server

TIMEOUT_SECONDS = 15


async def _app(scope: Scope, receive: Receive, send: Send) -> None:
    """The smallest application a server can run: it only answers the start and the stop."""
    if scope["type"] != "lifespan":
        return
    while True:
        message = await receive()
        if message["type"] == "lifespan.startup":
            await send({"type": "lifespan.startup.complete"})
        elif message["type"] == "lifespan.shutdown":
            await send({"type": "lifespan.shutdown.complete"})
            return


def test_it_serves_without_taking_over_the_stop_signals() -> None:
    async def scenario() -> tuple[object, object, bool]:
        before = (signal.getsignal(signal.SIGINT), signal.getsignal(signal.SIGTERM))
        server = unsignaled_server(_app, LOCAL_HOST, find_free_port())
        task = asyncio.create_task(server.serve())
        while not server.started:
            await asyncio.sleep(0.02)
        during = (signal.getsignal(signal.SIGINT), signal.getsignal(signal.SIGTERM))
        server.should_exit = True
        await task
        return before, during, True

    before, during, finished = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert during == before
    assert finished
