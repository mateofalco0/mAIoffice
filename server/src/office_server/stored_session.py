from dataclasses import dataclass


@dataclass(frozen=True)
class StoredSession:
    user_id: int
    expires_at: float
