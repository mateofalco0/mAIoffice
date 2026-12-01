from collections.abc import AsyncIterator
from contextlib import AbstractAsyncContextManager, asynccontextmanager

from fake_link import FakeLink

from office_connector.server_link import ServerLink


class FakeLinkOpener:
    """Opens links the way a script says: each attempt either fails to connect or connects."""

    def __init__(self, attempts: list[BaseException | None]) -> None:
        self._attempts = list(attempts)
        self.opened = 0

    def __call__(self) -> AbstractAsyncContextManager[ServerLink]:
        self.opened += 1
        return self._open(self._attempts.pop(0))

    @asynccontextmanager
    async def _open(self, failure: BaseException | None) -> AsyncIterator[ServerLink]:
        if failure is not None:
            raise failure
        yield FakeLink([])
