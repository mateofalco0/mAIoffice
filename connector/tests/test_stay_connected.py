import asyncio

import pytest
from fake_connector import FakeConnector
from fake_console import FakeConsole
from fake_link_opener import FakeLinkOpener
from websockets.exceptions import ConnectionClosedError, InvalidURI
from websockets.frames import Close

from office_connector.server_link import ServerLink
from office_connector.stay_connected import (
    INITIAL_RETRY_SECONDS,
    MAX_RETRY_SECONDS,
    stay_connected,
)
from office_connector.token_rejected_error import TokenRejectedError

DROPPED = ConnectionClosedError(None, None)
REJECTED = ConnectionClosedError(Close(4401, "unauthorized"), None)


class _Script:
    """How each connection ends: the opener decides if it connects, this decides how it goes."""

    def __init__(self, *outcomes: BaseException | None) -> None:
        self._outcomes = list(outcomes)
        self.delays: list[float] = []

    def make_connector(self, link: ServerLink) -> FakeConnector:
        return FakeConnector(self._outcomes.pop(0))

    async def sleep(self, seconds: float) -> None:
        self.delays.append(seconds)


def _go(opener: FakeLinkOpener, script: _Script, console: FakeConsole | None = None) -> FakeConsole:
    shown = console or FakeConsole()
    asyncio.run(
        asyncio.wait_for(stay_connected(opener, script.make_connector, shown, script.sleep), 5)
    )
    return shown


def test_a_server_that_ends_the_session_on_purpose_ends_the_program() -> None:
    script = _Script(None)

    _go(FakeLinkOpener([None]), script)

    assert script.delays == []


def test_a_server_that_cannot_be_reached_at_the_start_is_an_error_not_something_to_retry() -> None:
    script = _Script()

    with pytest.raises(OSError):
        _go(FakeLinkOpener([OSError("refused")]), script)

    assert script.delays == []


def test_a_dropped_connection_is_retried() -> None:
    opener = FakeLinkOpener([None, None])
    script = _Script(DROPPED, None)

    _go(opener, script)

    assert opener.opened == 2
    assert script.delays == [INITIAL_RETRY_SECONDS]


def test_the_wait_grows_while_the_server_stays_away_and_is_capped() -> None:
    attempts: list[BaseException | None] = [None, *[OSError("down")] * 8, None]
    script = _Script(DROPPED, None)

    _go(FakeLinkOpener(attempts), script)

    assert script.delays[:3] == [1.0, 2.0, 4.0]
    assert max(script.delays) == MAX_RETRY_SECONDS
    assert len(script.delays) == 9


def test_the_wait_starts_over_after_a_successful_reconnection() -> None:
    opener = FakeLinkOpener([None, OSError("down"), None, None])
    script = _Script(DROPPED, DROPPED, None)

    _go(opener, script)

    assert script.delays == [1.0, 2.0, 1.0]


def test_the_user_is_told_what_is_going_on() -> None:
    console = FakeConsole()

    _go(FakeLinkOpener([None, None]), _Script(DROPPED, None), console)

    assert any("Reconnecting in" in line for line in console.lines)


def test_an_address_that_can_never_work_is_not_retried() -> None:
    script = _Script(InvalidURI("nope", "bad"))

    with pytest.raises(InvalidURI):
        _go(FakeLinkOpener([None]), script)

    assert script.delays == []


def test_a_token_the_server_does_not_accept_is_not_retried() -> None:
    script = _Script(REJECTED)

    with pytest.raises(TokenRejectedError):
        _go(FakeLinkOpener([None]), script)

    assert script.delays == []
