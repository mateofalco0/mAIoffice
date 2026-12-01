from dataclasses import dataclass


@dataclass(frozen=True)
class LocalAccess:
    """A way in for the person at this computer, with no sign-up: a key printed in the terminal."""

    key: str
    # The account that person signs in as. It exists only to own their session.
    email: str
