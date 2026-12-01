from collections.abc import Awaitable, Callable
from contextlib import AbstractAsyncContextManager
from typing import Protocol

from websockets.exceptions import ConnectionClosed, InvalidURI, WebSocketException

from office_connector.console import Console
from office_connector.server_link import ServerLink
from office_connector.token_rejected_error import TokenRejectedError

INITIAL_RETRY_SECONDS = 1.0
MAX_RETRY_SECONDS = 30.0
# What the server closes a connection with when it does not know the token.
UNAUTHORIZED_CLOSE_CODE = 4401


class RunnableConnector(Protocol):
    async def run(self) -> None: ...


LinkOpener = Callable[[], AbstractAsyncContextManager[ServerLink]]
ConnectorFactory = Callable[[ServerLink], RunnableConnector]
Sleep = Callable[[float], Awaitable[None]]


async def stay_connected(
    open_link: LinkOpener, make_connector: ConnectorFactory, console: Console, sleep: Sleep
) -> None:
    """Keeps the connector online: a connection that drops is retried with growing waits."""
    delay = INITIAL_RETRY_SECONDS
    connected_before = False
    while True:
        try:
            async with open_link() as link:
                connected_before = True
                delay = INITIAL_RETRY_SECONDS
                await make_connector(link).run()
            # The server closed the session on purpose, so there is nothing to come back to.
            return
        except InvalidURI:
            raise
        except (OSError, WebSocketException) as error:
            _refuse_to_retry_a_rejected_token(error)
            # Failing before ever connecting is most likely a typo, so it is reported at once.
            if not connected_before:
                raise
            console.show(f"Lost the connection to the server ({error}).")
        console.show(f"Reconnecting in {delay:g} seconds…")
        await sleep(delay)
        delay = min(delay * 2, MAX_RETRY_SECONDS)


def _refuse_to_retry_a_rejected_token(error: BaseException) -> None:
    # Asking again with the same token would only get the same answer.
    rejected = (
        isinstance(error, ConnectionClosed)
        and error.rcvd is not None
        and error.rcvd.code == UNAUTHORIZED_CLOSE_CODE
    )
    if rejected:
        raise TokenRejectedError from error
