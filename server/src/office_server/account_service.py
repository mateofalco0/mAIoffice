import re
from collections.abc import Callable

from office_server.account import Account
from office_server.account_store import AccountStore
from office_server.invalid_credentials_error import InvalidCredentialsError
from office_server.invalid_email_error import InvalidEmailError
from office_server.password_hasher import PasswordHasher
from office_server.tokens import hash_token, new_token
from office_server.too_many_attempts_error import TooManyAttemptsError
from office_server.weak_password_error import WeakPasswordError

MIN_PASSWORD_LENGTH = 10
MAX_FAILED_ATTEMPTS = 5
LOCK_SECONDS = 60.0
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class AccountService:
    def __init__(
        self,
        store: AccountStore,
        hasher: PasswordHasher,
        now: Callable[[], float],
        session_seconds: float,
    ) -> None:
        self._store = store
        self._hasher = hasher
        self._now = now
        self._session_seconds = session_seconds
        self._failures: dict[str, list[float]] = {}
        # Checked when the email is unknown too, so how long a login takes does not say who exists.
        self._decoy_hash = hasher.hash("not the password of anyone")

    def register(self, email: str, password: str) -> tuple[Account, str]:
        normalized = email.strip().lower()
        if EMAIL_PATTERN.match(normalized) is None:
            raise InvalidEmailError(email)
        if len(password) < MIN_PASSWORD_LENGTH:
            raise WeakPasswordError(MIN_PASSWORD_LENGTH)
        user_id = self._store.create_user(normalized, self._hasher.hash(password))
        return Account(user_id, normalized), self._open_session(user_id)

    def login(self, email: str, password: str) -> tuple[Account, str]:
        normalized = email.strip().lower()
        self._refuse_if_locked(normalized)
        user = self._store.find_by_email(normalized)
        correct = self._hasher.verify(password, user.password_hash if user else self._decoy_hash)
        if user is None or not correct:
            self._failures.setdefault(normalized, []).append(self._now())
            raise InvalidCredentialsError
        self._failures.pop(normalized, None)
        return Account(user.id, user.email), self._open_session(user.id)

    def local_account(self, email: str) -> Account:
        """The account of the one person at this computer, made the first time it is asked for."""
        user = self._store.find_by_email(email)
        if user is not None:
            return Account(user.id, user.email)
        # Nobody is given this password, so the account can only be entered from here.
        return Account(self._store.create_user(email, self._hasher.hash(new_token())), email)

    def sign_in_local(self, email: str) -> tuple[Account, str]:
        account = self.local_account(email)
        return account, self._open_session(account.id)

    def logout(self, session_token: str) -> None:
        self._store.delete_session(hash_token(session_token))

    def account_for_session(self, session_token: str) -> Account | None:
        fingerprint = hash_token(session_token)
        session = self._store.find_session(fingerprint)
        if session is None:
            return None
        if session.expires_at <= self._now():
            self._store.delete_session(fingerprint)
            return None
        return self._store.find_user(session.user_id)

    def create_connector_token(self, account: Account) -> str:
        token = new_token()
        self._store.add_connector_token(hash_token(token), account.id)
        return token

    def account_for_connector_token(self, token: str) -> Account | None:
        user_id = self._store.find_connector_token(hash_token(token))
        return None if user_id is None else self._store.find_user(user_id)

    def _open_session(self, user_id: int) -> str:
        token = new_token()
        self._store.add_session(hash_token(token), user_id, self._now() + self._session_seconds)
        return token

    def _refuse_if_locked(self, email: str) -> None:
        recent = [at for at in self._failures.get(email, []) if self._now() - at < LOCK_SECONDS]
        self._failures[email] = recent
        if len(recent) >= MAX_FAILED_ATTEMPTS:
            raise TooManyAttemptsError(email)
