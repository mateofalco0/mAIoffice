from office_server.pairing_session import PairingSession
from office_server.peer import Peer
from office_server.side import Side


class AccountSessions:
    """Who is connected for each account: one connector and one browser, never mixed up."""

    def __init__(self) -> None:
        self._sessions: dict[int, PairingSession] = {}

    def connect_connector(self, account_id: int, connector: Peer) -> None:
        # A newer connector replaces the older one, such as after a restart.
        self._session(account_id).connector = connector

    def disconnect_connector(self, account_id: int, connector: Peer) -> None:
        session = self._sessions.get(account_id)
        # A replaced connection leaving must not take down the one that replaced it.
        if session is not None and session.connector is connector:
            session.connector = None
            self._forget_if_empty(account_id)

    def attach_browser(self, account_id: int, browser: Peer) -> None:
        # A reloaded page replaces the previous browser instead of being refused.
        self._session(account_id).browser = browser

    def detach_browser(self, account_id: int, browser: Peer) -> None:
        session = self._sessions.get(account_id)
        if session is not None and session.browser is browser:
            session.browser = None
            self._forget_if_empty(account_id)

    def connector_online(self, account_id: int) -> bool:
        session = self._sessions.get(account_id)
        return session is not None and session.connector is not None

    def counterpart(self, account_id: int, sender: Side) -> Peer | None:
        session = self._sessions.get(account_id)
        if session is None:
            return None
        return session.browser if sender is Side.CONNECTOR else session.connector

    def is_empty(self) -> bool:
        return not self._sessions

    def _session(self, account_id: int) -> PairingSession:
        return self._sessions.setdefault(account_id, PairingSession())

    def _forget_if_empty(self, account_id: int) -> None:
        session = self._sessions[account_id]
        if session.connector is None and session.browser is None:
            del self._sessions[account_id]
