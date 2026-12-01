import pytest

from office_server.password_hasher import PasswordHasher


def test_a_password_is_never_stored_as_typed() -> None:
    stored = PasswordHasher().hash("correct horse battery")

    assert "correct horse battery" not in stored


def test_the_right_password_is_accepted_and_a_wrong_one_is_not() -> None:
    hasher = PasswordHasher()
    stored = hasher.hash("correct horse battery")

    assert hasher.verify("correct horse battery", stored)
    assert not hasher.verify("Correct horse battery", stored)


def test_the_same_password_hashes_differently_each_time() -> None:
    hasher = PasswordHasher()

    assert hasher.hash("correct horse battery") != hasher.hash("correct horse battery")


@pytest.mark.parametrize(
    "damaged", ["", "plain", "scrypt$1$2", "scrypt$a$b$c$d$e", "md5$1$1$1$00$00"]
)
def test_a_stored_value_that_is_damaged_never_verifies(damaged: str) -> None:
    assert not PasswordHasher().verify("anything", damaged)
