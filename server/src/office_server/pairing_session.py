from dataclasses import dataclass

from office_server.peer import Peer


@dataclass
class PairingSession:
    connector: Peer | None = None
    browser: Peer | None = None
