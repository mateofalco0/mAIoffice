import hashlib
import secrets

TOKEN_BYTES = 32


def new_token() -> str:
    return secrets.token_urlsafe(TOKEN_BYTES)


def hash_token(token: str) -> str:
    """What is kept in the database: whoever reads it cannot use it to sign in."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
