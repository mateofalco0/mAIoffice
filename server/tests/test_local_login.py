from pathlib import Path

from fastapi.testclient import TestClient

from office_server.app import create_app
from office_server.local_access import LocalAccess
from office_server.server_settings import ServerSettings

ACCESS = LocalAccess(key="a-long-random-key-for-this-machine", email="local@office.local")


def _client(tmp_path: Path, access: LocalAccess | None = ACCESS) -> TestClient:
    settings = ServerSettings(tmp_path / "office.db", frozenset(), False, 14)
    return TestClient(create_app(settings, local_access=access), follow_redirects=False)


def test_the_right_key_signs_the_person_in_and_sends_them_to_the_office(tmp_path: Path) -> None:
    client = _client(tmp_path)

    response = client.get("/api/local-login", params={"key": ACCESS.key})

    assert response.status_code == 303
    assert response.headers["location"] == "/"
    assert client.get("/api/me").json() == {"email": "local@office.local", "local": True}


def test_the_cookie_it_sets_cannot_be_read_by_scripts(tmp_path: Path) -> None:
    cookie = (
        _client(tmp_path).get("/api/local-login", params={"key": ACCESS.key}).headers["set-cookie"]
    )

    assert "httponly" in cookie.lower()


def test_coming_back_with_the_same_key_reuses_the_same_account(tmp_path: Path) -> None:
    client = _client(tmp_path)
    client.get("/api/local-login", params={"key": ACCESS.key})
    first = client.get("/api/me").json()
    client.cookies.clear()

    client.get("/api/local-login", params={"key": ACCESS.key})

    assert client.get("/api/me").json() == first


def test_a_wrong_key_is_refused_and_signs_nobody_in(tmp_path: Path) -> None:
    client = _client(tmp_path)

    response = client.get("/api/local-login", params={"key": "guess"})

    assert response.status_code == 403
    assert client.get("/api/me").status_code == 401


def test_no_key_at_all_is_refused(tmp_path: Path) -> None:
    assert _client(tmp_path).get("/api/local-login").status_code == 403


def test_the_door_does_not_exist_when_the_server_is_not_in_local_mode(tmp_path: Path) -> None:
    client = _client(tmp_path, access=None)

    assert client.get("/api/local-login", params={"key": ACCESS.key}).status_code == 404


def test_nobody_can_sign_in_to_the_local_account_with_a_password(tmp_path: Path) -> None:
    client = _client(tmp_path)
    client.get("/api/local-login", params={"key": ACCESS.key})

    response = client.post(
        "/api/login", json={"email": ACCESS.email, "password": "correct horse battery"}
    )

    assert response.status_code == 401


def test_a_person_who_signed_up_is_not_mistaken_for_the_local_one(tmp_path: Path) -> None:
    client = _client(tmp_path)

    client.post(
        "/api/register", json={"email": "ana@example.com", "password": "correct horse battery"}
    )

    assert client.get("/api/me").json() == {"email": "ana@example.com", "local": False}
