from collections.abc import Iterator
from contextlib import contextmanager

import uvicorn
from starlette.types import ASGIApp


class _UnsignaledServer(uvicorn.Server):
    """A uvicorn server that never touches the stop signals of the process it lives in."""

    # uvicorn replaces SIGINT and SIGTERM while it serves. Two servers in one program then fight
    # over them and a stop request gets lost, so the program decides what a signal means instead.
    @contextmanager
    def capture_signals(self) -> Iterator[None]:
        yield


def unsignaled_server(app: ASGIApp, host: str, port: int) -> uvicorn.Server:
    return _UnsignaledServer(uvicorn.Config(app, host=host, port=port, log_level="warning"))
