import re

from office_server.pairing_code import generate_pairing_code

URL_SAFE = re.compile(r"^[A-Za-z0-9_-]+$")
MIN_LENGTH_FOR_128_BITS = 22


def test_codes_are_long_enough_to_be_unguessable() -> None:
    assert len(generate_pairing_code()) >= MIN_LENGTH_FOR_128_BITS


def test_codes_are_safe_to_put_in_a_url() -> None:
    assert URL_SAFE.match(generate_pairing_code())


def test_two_codes_are_never_the_same() -> None:
    assert generate_pairing_code() != generate_pairing_code()
