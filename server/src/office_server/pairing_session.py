from dataclasses import dataclass

from office_server.peer import Peer


@dataclass
class PairingSession:
    connector: Peer
    browser: Peer | None = None
