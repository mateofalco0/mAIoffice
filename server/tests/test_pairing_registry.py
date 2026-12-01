import pytest
from fake_peer import FakePeer

from office_server.pairing_registry import PairingRegistry
from office_server.side import Side
from office_server.unknown_pairing_code_error import UnknownPairingCodeError


def test_the_browser_is_answered_by_the_connector_that_opened_the_session() -> None:
    registry = PairingRegistry()
    connector = FakePeer()

    code = registry.open_session(connector)

    assert registry.counterpart(code, Side.BROWSER) is connector


def test_the_connector_has_no_counterpart_until_a_browser_attaches() -> None:
    registry = PairingRegistry()
    code = registry.open_session(FakePeer())

    assert registry.counterpart(code, Side.CONNECTOR) is None


def test_an_attached_browser_is_the_counterpart_of_the_connector() -> None:
    registry = PairingRegistry()
    browser = FakePeer()
    code = registry.open_session(FakePeer())

    registry.attach_browser(code, browser)

    assert registry.counterpart(code, Side.CONNECTOR) is browser


def test_attaching_to_an_unknown_code_is_refused() -> None:
    with pytest.raises(UnknownPairingCodeError):
        PairingRegistry().attach_browser("nope", FakePeer())


def test_a_second_browser_replaces_the_first() -> None:
    registry = PairingRegistry()
    second = FakePeer()
    code = registry.open_session(FakePeer())
    registry.attach_browser(code, FakePeer())

    registry.attach_browser(code, second)

    assert registry.counterpart(code, Side.CONNECTOR) is second


def test_detaching_the_browser_leaves_the_connector_alone() -> None:
    registry = PairingRegistry()
    connector = FakePeer()
    browser = FakePeer()
    code = registry.open_session(connector)
    registry.attach_browser(code, browser)

    registry.detach_browser(code, browser)

    assert registry.counterpart(code, Side.CONNECTOR) is None
    assert registry.counterpart(code, Side.BROWSER) is connector


def test_detaching_a_replaced_browser_keeps_the_current_one() -> None:
    registry = PairingRegistry()
    old = FakePeer()
    current = FakePeer()
    code = registry.open_session(FakePeer())
    registry.attach_browser(code, old)
    registry.attach_browser(code, current)

    registry.detach_browser(code, old)

    assert registry.counterpart(code, Side.CONNECTOR) is current


def test_detaching_from_an_unknown_code_does_nothing() -> None:
    PairingRegistry().detach_browser("nope", FakePeer())


def test_closing_a_session_forgets_both_sides() -> None:
    registry = PairingRegistry()
    code = registry.open_session(FakePeer())
    registry.attach_browser(code, FakePeer())

    registry.close_session(code)

    assert registry.counterpart(code, Side.CONNECTOR) is None
    assert registry.counterpart(code, Side.BROWSER) is None
    with pytest.raises(UnknownPairingCodeError):
        registry.attach_browser(code, FakePeer())


def test_closing_an_unknown_session_does_nothing() -> None:
    PairingRegistry().close_session("nope")


def test_sessions_are_isolated_from_each_other() -> None:
    registry = PairingRegistry()
    first_connector = FakePeer()
    second_connector = FakePeer()
    first_code = registry.open_session(first_connector)
    second_code = registry.open_session(second_connector)

    assert first_code != second_code
    assert registry.counterpart(first_code, Side.BROWSER) is first_connector
    assert registry.counterpart(second_code, Side.BROWSER) is second_connector
