from pathlib import Path

import pytest

from office_server.account_store import AccountStore
from office_server.email_taken_error import EmailTakenError


def _store(tmp_path: Path) -> AccountStore:
    return AccountStore(tmp_path / "office.db")


def test_a_new_user_can_be_found_by_email_and_by_id(tmp_path: Path) -> None:
    store = _store(tmp_path)

    user_id = store.create_user("ana@example.com", "hash-1")

    found = store.find_by_email("ana@example.com")
    assert found is not None and found.id == user_id and found.password_hash == "hash-1"
    assert store.find_user(user_id) is not None


def test_an_unknown_user_is_not_found(tmp_path: Path) -> None:
    store = _store(tmp_path)

    assert store.find_by_email("nobody@example.com") is None
    assert store.find_user(999) is None


def test_two_accounts_cannot_share_an_email(tmp_path: Path) -> None:
    store = _store(tmp_path)
    store.create_user("ana@example.com", "hash-1")

    with pytest.raises(EmailTakenError):
        store.create_user("ana@example.com", "hash-2")


def test_everything_survives_opening_the_database_again(tmp_path: Path) -> None:
    user_id = _store(tmp_path).create_user("ana@example.com", "hash-1")

    assert _store(tmp_path).find_user(user_id) is not None


def test_a_session_is_found_until_it_is_deleted(tmp_path: Path) -> None:
    store = _store(tmp_path)
    user_id = store.create_user("ana@example.com", "hash-1")
    store.add_session("fingerprint", user_id, expires_at=2000.0)

    found = store.find_session("fingerprint")
    assert found is not None and (found.user_id, found.expires_at) == (user_id, 2000.0)

    store.delete_session("fingerprint")
    assert store.find_session("fingerprint") is None


def test_a_connector_token_belongs_to_the_user_who_made_it(tmp_path: Path) -> None:
    store = _store(tmp_path)
    user_id = store.create_user("ana@example.com", "hash-1")
    store.add_connector_token("fingerprint", user_id)

    assert store.find_connector_token("fingerprint") == user_id
    assert store.find_connector_token("other") is None


def test_the_database_folder_is_created_when_missing(tmp_path: Path) -> None:
    store = AccountStore(tmp_path / "deep" / "er" / "office.db")

    assert store.create_user("ana@example.com", "hash-1") > 0
