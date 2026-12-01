import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from pathlib import Path

from office_server.account import Account
from office_server.email_taken_error import EmailTakenError
from office_server.stored_session import StoredSession
from office_server.stored_user import StoredUser

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS connector_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id)
);
"""


class AccountStore:
    """Users, their sessions and their connector tokens, kept in a SQLite file."""

    def __init__(self, path: Path) -> None:
        self._path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as connection:
            connection.executescript(SCHEMA)

    def create_user(self, email: str, password_hash: str) -> int:
        try:
            with self._connect() as connection:
                cursor = connection.execute(
                    "INSERT INTO users (email, password_hash) VALUES (?, ?)", (email, password_hash)
                )
                return int(cursor.lastrowid or 0)
        except sqlite3.IntegrityError as error:
            raise EmailTakenError(email) from error

    def find_by_email(self, email: str) -> StoredUser | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT id, email, password_hash FROM users WHERE email = ?", (email,)
            ).fetchone()
        return None if row is None else StoredUser(*row)

    def find_user(self, user_id: int) -> Account | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT id, email FROM users WHERE id = ?", (user_id,)
            ).fetchone()
        return None if row is None else Account(*row)

    def add_session(self, token_hash: str, user_id: int, expires_at: float) -> None:
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                (token_hash, user_id, expires_at),
            )

    def find_session(self, token_hash: str) -> StoredSession | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT user_id, expires_at FROM sessions WHERE token_hash = ?", (token_hash,)
            ).fetchone()
        return None if row is None else StoredSession(*row)

    def delete_session(self, token_hash: str) -> None:
        with self._connect() as connection:
            connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))

    def add_connector_token(self, token_hash: str, user_id: int) -> None:
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO connector_tokens (token_hash, user_id) VALUES (?, ?)",
                (token_hash, user_id),
            )

    def find_connector_token(self, token_hash: str) -> int | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT user_id FROM connector_tokens WHERE token_hash = ?", (token_hash,)
            ).fetchone()
        return None if row is None else int(row[0])

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        # One short connection per operation: simple, and safe to use from any thread.
        with closing(sqlite3.connect(self._path)) as connection:
            connection.execute("PRAGMA foreign_keys = ON")
            with connection:
                yield connection
