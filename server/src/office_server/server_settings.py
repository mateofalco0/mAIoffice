from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

DEFAULT_DATABASE_PATH = Path.home() / ".office-server" / "office.db"
# The addresses the web app is served from while developing; a real deployment names its own.
DEFAULT_ALLOWED_ORIGINS = "http://127.0.0.1:5173,http://localhost:5173"
DEFAULT_SESSION_DAYS = 14
TRUE_VALUES = frozenset({"1", "true", "yes", "on"})


@dataclass(frozen=True)
class ServerSettings:
    database_path: Path
    # Pages allowed to talk to the server with the visitor's cookie.
    allowed_origins: frozenset[str]
    # True once the server is behind HTTPS, so the cookie never travels in the clear.
    secure_cookies: bool
    session_days: int

    @classmethod
    def from_environment(cls, environ: Mapping[str, str]) -> "ServerSettings":
        origins = environ.get("OFFICE_ALLOWED_ORIGINS", DEFAULT_ALLOWED_ORIGINS)
        return cls(
            database_path=Path(environ.get("OFFICE_DATABASE_PATH", str(DEFAULT_DATABASE_PATH))),
            allowed_origins=frozenset(
                origin.strip() for origin in origins.split(",") if origin.strip()
            ),
            secure_cookies=environ.get("OFFICE_SECURE_COOKIES", "").lower() in TRUE_VALUES,
            session_days=int(environ.get("OFFICE_SESSION_DAYS", str(DEFAULT_SESSION_DAYS))),
        )
