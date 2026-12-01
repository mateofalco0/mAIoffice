from fake_peer import FakePeer

from office_server.account_sessions import AccountSessions
from office_server.side import Side


def test_a_browser_is_answered_by_the_connector_of_the_same_account() -> None:
    sessions = AccountSessions()
    connector = FakePeer()
    sessions.connect_connector(1, connector)

    assert sessions.counterpart(1, Side.BROWSER) is connector


def test_the_connector_of_one_account_never_reaches_the_browser_of_another() -> None:
    sessions = AccountSessions()
    sessions.connect_connector(1, FakePeer())
    sessions.attach_browser(2, FakePeer())

    assert sessions.counterpart(2, Side.BROWSER) is None
    assert sessions.counterpart(1, Side.CONNECTOR) is None


def test_the_connector_has_no_counterpart_until_a_browser_attaches() -> None:
    sessions = AccountSessions()
    sessions.connect_connector(1, FakePeer())

    assert sessions.counterpart(1, Side.CONNECTOR) is None


def test_an_attached_browser_is_the_counterpart_of_the_connector() -> None:
    sessions = AccountSessions()
    browser = FakePeer()
    sessions.attach_browser(1, browser)

    assert sessions.counterpart(1, Side.CONNECTOR) is browser


def test_a_browser_can_arrive_before_the_connector() -> None:
    sessions = AccountSessions()
    sessions.attach_browser(1, FakePeer())

    assert not sessions.connector_online(1)
    assert sessions.counterpart(1, Side.BROWSER) is None


def test_a_newer_connection_replaces_the_older_one() -> None:
    sessions = AccountSessions()
    old, new = FakePeer(), FakePeer()
    sessions.connect_connector(1, old)
    sessions.connect_connector(1, new)

    assert sessions.counterpart(1, Side.BROWSER) is new


def test_a_replaced_connection_leaving_does_not_take_the_new_one_offline() -> None:
    sessions = AccountSessions()
    old, new = FakePeer(), FakePeer()
    sessions.connect_connector(1, old)
    sessions.connect_connector(1, new)

    sessions.disconnect_connector(1, old)

    assert sessions.connector_online(1)


def test_the_connector_is_offline_once_it_leaves() -> None:
    sessions = AccountSessions()
    connector = FakePeer()
    sessions.connect_connector(1, connector)

    sessions.disconnect_connector(1, connector)

    assert not sessions.connector_online(1)


def test_a_browser_that_was_replaced_leaving_keeps_the_new_one() -> None:
    sessions = AccountSessions()
    old, new = FakePeer(), FakePeer()
    sessions.attach_browser(1, old)
    sessions.attach_browser(1, new)

    sessions.detach_browser(1, old)

    assert sessions.counterpart(1, Side.CONNECTOR) is new


def test_leaving_an_account_that_was_never_there_does_nothing() -> None:
    sessions = AccountSessions()

    sessions.disconnect_connector(7, FakePeer())
    sessions.detach_browser(7, FakePeer())

    assert not sessions.connector_online(7)


def test_nobody_is_online_for_an_account_with_no_session() -> None:
    assert not AccountSessions().connector_online(1)
    assert AccountSessions().counterpart(1, Side.BROWSER) is None


def test_an_account_with_nobody_left_is_forgotten() -> None:
    sessions = AccountSessions()
    connector, browser = FakePeer(), FakePeer()
    sessions.connect_connector(1, connector)
    sessions.attach_browser(1, browser)

    sessions.disconnect_connector(1, connector)
    sessions.detach_browser(1, browser)

    assert sessions.is_empty()
