import json
import os
from pathlib import Path

from office_app.local_credentials import LocalCredentials

OWNER_ONLY = 0o600


class CredentialsStore:
    """The keys of this installation, in a file that only its owner can read."""

    def __init__(self, path: Path) -> None:
        self._path = path

    def load(self) -> LocalCredentials | None:
        # A missing or damaged file just means starting with new keys.
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
        except (FileNotFoundError, json.JSONDecodeError):
            return None
        if not isinstance(raw, dict):
            return None
        key, token = raw.get("key"), raw.get("connector_token")
        if not isinstance(key, str) or not isinstance(token, str):
            return None
        return LocalCredentials(key, token)

    def save(self, credentials: LocalCredentials) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        # Written beside the file and moved over it, so a crash never leaves half a file, and
        # created readable by the owner alone so the keys are never visible even for a moment.
        temporary = self._path.with_suffix(".tmp")
        descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, OWNER_ONLY)
        with os.fdopen(descriptor, "w", encoding="utf-8") as file:
            json.dump(
                {"key": credentials.key, "connector_token": credentials.connector_token}, file
            )
        temporary.replace(self._path)
