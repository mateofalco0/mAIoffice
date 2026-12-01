from dataclasses import dataclass


@dataclass(frozen=True)
class StoredUser:
    id: int
    email: str
    password_hash: str
