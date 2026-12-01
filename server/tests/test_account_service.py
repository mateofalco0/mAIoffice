from pathlib import Path

import pytest

from office_server.account_service import AccountService
from office_server.account_store import AccountStore
from office_server.email_taken_error import EmailTakenError
from office_server.invalid_credentials_error import InvalidCredentialsError
from office_server.invalid_email_error import InvalidEmailError
from office_server.password_hasher import PasswordHasher
from office_server.too_many_attempts_error import TooManyAttemptsError
from office_server.weak_password_error import WeakPasswordError

PASSWORD = "correct horse battery"
DAY = 24 * 60 * 60


class _Clock:
    def __init__(self) -> None:
        self.now = 1_000.0

    def __call__(self) -> float:
        return self.now


def _service(tmp_path: Path, clock: _Clock | None = None) -> AccountService:
    return AccountService(
        AccountStore(tmp_path / "office.db"),
        PasswordHasher(),
        clock or _Clock(),
        session_seconds=14 * DAY,
    )


def test_registering_signs_the_new_user_in(tmp_path: Path) -> None:
    service = _service(tmp_path)

    account, token = service.register("Ana@Example.com", PASSWORD)

    assert account.email == "ana@example.com"
    assert service.account_for_session(token) == account


@pytest.mark.parametrize(
    "email", ["", "no-at-sign", "a@b", "two@@example.com", "spa ce@example.com"]
)
def test_an_email_that_is_not_one_is_refused(tmp_path: Path, email: str) -> None:
    with pytest.raises(InvalidEmailError):
        _service(tmp_path).register(email, PASSWORD)


def test_a_short_password_is_refused(tmp_path: Path) -> None:
    with pytest.raises(WeakPasswordError):
        _service(tmp_path).register("ana@example.com", "short")


def test_an_email_that_is_taken_is_refused_whatever_its_capitals(tmp_path: Path) -> None:
    service = _service(tmp_path)
    service.register("ana@example.com", PASSWORD)

    with pytest.raises(EmailTakenError):
        service.register("ANA@example.com", PASSWORD)


def test_logging_in_gives_a_new_session(tmp_path: Path) -> None:
    service = _service(tmp_path)
    registered, first = service.register("ana@example.com", PASSWORD)

    account, second = service.login("ana@example.com", PASSWORD)

    assert account == registered
    assert second != first
    assert service.account_for_session(second) == account


@pytest.mark.parametrize(
    ("email", "password"),
    [("ana@example.com", "wrong password!"), ("ghost@example.com", PASSWORD)],
)
def test_a_wrong_password_or_an_unknown_user_gets_the_same_refusal(
    tmp_path: Path, email: str, password: str
) -> None:
    service = _service(tmp_path)
    service.register("ana@example.com", PASSWORD)

    with pytest.raises(InvalidCredentialsError):
        service.login(email, password)


def test_too_many_wrong_passwords_lock_the_account_for_a_while(tmp_path: Path) -> None:
    clock = _Clock()
    service = _service(tmp_path, clock)
    service.register("ana@example.com", PASSWORD)
    for _ in range(5):
        with pytest.raises(InvalidCredentialsError):
            service.login("ana@example.com", "wrong password!")

    with pytest.raises(TooManyAttemptsError):
        service.login("ana@example.com", PASSWORD)

    clock.now += 61
    assert service.login("ana@example.com", PASSWORD)[0].email == "ana@example.com"


def test_a_good_login_wipes_the_count_of_failures(tmp_path: Path) -> None:
    service = _service(tmp_path)
    service.register("ana@example.com", PASSWORD)
    for _ in range(4):
        with pytest.raises(InvalidCredentialsError):
            service.login("ana@example.com", "wrong password!")
    service.login("ana@example.com", PASSWORD)

    with pytest.raises(InvalidCredentialsError):
        service.login("ana@example.com", "wrong password!")


def test_a_session_ends_when_the_user_logs_out(tmp_path: Path) -> None:
    service = _service(tmp_path)
    _, token = service.register("ana@example.com", PASSWORD)

    service.logout(token)

    assert service.account_for_session(token) is None


def test_a_session_stops_working_once_it_has_expired(tmp_path: Path) -> None:
    clock = _Clock()
    service = _service(tmp_path, clock)
    _, token = service.register("ana@example.com", PASSWORD)

    clock.now += 15 * DAY

    assert service.account_for_session(token) is None


def test_a_session_nobody_issued_is_not_valid(tmp_path: Path) -> None:
    assert _service(tmp_path).account_for_session("made-up") is None


def test_a_connector_token_identifies_its_owner_and_nobody_else(tmp_path: Path) -> None:
    service = _service(tmp_path)
    account, _ = service.register("ana@example.com", PASSWORD)

    token = service.create_connector_token(account)

    assert service.account_for_connector_token(token) == account
    assert service.account_for_connector_token("made-up") is None


def test_a_session_cookie_is_not_a_connector_token(tmp_path: Path) -> None:
    service = _service(tmp_path)
    _, session = service.register("ana@example.com", PASSWORD)

    assert service.account_for_connector_token(session) is None


def test_the_local_account_is_made_the_first_time_and_reused_after(tmp_path: Path) -> None:
    service = _service(tmp_path)

    first, first_session = service.sign_in_local("local@office.local")
    second, second_session = service.sign_in_local("local@office.local")

    assert first == second
    assert first_session != second_session
    assert service.account_for_session(second_session) == first


def test_nobody_knows_the_password_of_the_local_account(tmp_path: Path) -> None:
    service = _service(tmp_path)
    service.sign_in_local("local@office.local")

    with pytest.raises(InvalidCredentialsError):
        service.login("local@office.local", "correct horse battery")


def test_asking_for_the_local_account_opens_no_session(tmp_path: Path) -> None:
    service = _service(tmp_path)

    first = service.local_account("local@office.local")

    assert service.local_account("local@office.local") == first
    assert service.account_for_session("anything") is None
