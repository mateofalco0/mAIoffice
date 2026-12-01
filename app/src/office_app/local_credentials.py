from dataclasses import dataclass


@dataclass(frozen=True)
class LocalCredentials:
    # The key in the link the terminal prints. It lets the person at this computer into the page.
    key: str
    # What the connector inside this same program proves itself with.
    connector_token: str
