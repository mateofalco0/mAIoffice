from office_server.tokens import hash_token, new_token


def test_tokens_cannot_be_guessed_or_repeated() -> None:
    assert len(new_token()) >= 43
    assert new_token() != new_token()


def test_what_is_kept_is_a_fingerprint_not_the_token() -> None:
    token = new_token()

    assert hash_token(token) != token
    assert hash_token(token) == hash_token(token)
    assert hash_token(token) != hash_token(new_token())
