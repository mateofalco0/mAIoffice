import secrets

# 16 random bytes are 128 bits: a code nobody can guess, and it is the only key to a session.
PAIRING_CODE_BYTES = 16


def generate_pairing_code() -> str:
    return secrets.token_urlsafe(PAIRING_CODE_BYTES)
