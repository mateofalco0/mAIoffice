import hashlib
import hmac
import os

PREFIX = "scrypt"
SCRYPT_N = 2**14
SCRYPT_R = 8
SCRYPT_P = 1
SALT_BYTES = 16
KEY_BYTES = 32
STORED_PARTS = 6


class PasswordHasher:
    def hash(self, password: str) -> str:
        salt = os.urandom(SALT_BYTES)
        key = hashlib.scrypt(
            password.encode("utf-8"), salt=salt, n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P, dklen=KEY_BYTES
        )
        return f"{PREFIX}${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${salt.hex()}${key.hex()}"

    def verify(self, password: str, stored: str) -> bool:
        parts = stored.split("$")
        if len(parts) != STORED_PARTS or parts[0] != PREFIX:
            return False
        try:
            n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
            salt, expected = bytes.fromhex(parts[4]), bytes.fromhex(parts[5])
            key = hashlib.scrypt(
                password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=len(expected)
            )
        except ValueError:
            return False
        # Compared in constant time, so the time taken does not say how much of it matched.
        return hmac.compare_digest(key, expected)
