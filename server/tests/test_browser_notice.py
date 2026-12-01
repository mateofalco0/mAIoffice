import asyncio

from fake_peer import FakePeer
from office_protocol.connector_status_changed import ConnectorStatusChanged

from office_server.account_sessions import AccountSessions
from office_server.browser_notice import notify_browser
from office_server.relay import Relay


class _LeavingPeer:
    async def send_text(self, data: str) -> None:
        raise RuntimeError('Cannot call "send" once a close message has been sent.')


def test_a_browser_that_is_there_is_told() -> None:
    registry = AccountSessions()
    browser = FakePeer()
    code = 1
    registry.connect_connector(code, FakePeer())
    registry.attach_browser(code, browser)

    asyncio.run(notify_browser(Relay(registry), code, ConnectorStatusChanged(online=True)))

    assert len(browser.sent) == 1


def test_a_browser_that_left_on_the_way_is_not_an_error() -> None:
    registry = AccountSessions()
    code = 1
    registry.connect_connector(code, FakePeer())
    registry.attach_browser(code, _LeavingPeer())

    asyncio.run(notify_browser(Relay(registry), code, ConnectorStatusChanged(online=False)))
