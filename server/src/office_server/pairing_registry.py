from office_server.pairing_code import generate_pairing_code
from office_server.pairing_session import PairingSession
from office_server.peer import Peer
from office_server.side import Side
from office_server.unknown_pairing_code_error import UnknownPairingCodeError


class PairingRegistry:
    def __init__(self) -> None:
        self._sessions: dict[str, PairingSession] = {}

    def open_session(self, connector: Peer) -> str:
        code = generate_pairing_code()
        self._sessions[code] = PairingSession(connector)
        return code

    def attach_browser(self, code: str, browser: Peer) -> None:
        session = self._sessions.get(code)
        if session is None:
            raise UnknownPairingCodeError(code)
        # A reloaded page replaces the previous browser instead of being refused.
        session.browser = browser

    def detach_browser(self, code: str, browser: Peer) -> None:
        session = self._sessions.get(code)
        # A replaced browser must not detach the one that took its place.
        if session is not None and session.browser is browser:
            session.browser = None

    def close_session(self, code: str) -> None:
        self._sessions.pop(code, None)

    def counterpart(self, code: str, sender: Side) -> Peer | None:
        session = self._sessions.get(code)
        if session is None:
            return None
        return session.browser if sender is Side.CONNECTOR else session.connector
