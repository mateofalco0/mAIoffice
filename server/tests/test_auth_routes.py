from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from office_server.app import create_app
from office_server.server_settings import ServerSettings

CREDENTIALS = {"email": "ana@example.com", "password": "correct horse battery"}
ORIGIN = "http://127.0.0.1:5173"


def _client(tmp_path: Path, *, secure: bool = False) -> TestClient:
    settings = ServerSettings(
        database_path=tmp_path / "office.db",
        allowed_origins=frozenset({ORIGIN}),
        secure_cookies=secure,
        session_days=14,
    )
    return TestClient(create_app(settings))


def test_registering_creates_the_account_and_signs_in(tmp_path: Path) -> None:
    client = _client(tmp_path)

    response = client.post("/api/register", json=CREDENTIALS)

    assert response.status_code == 201
    assert response.json() == {"email": "ana@example.com", "local": False}
    assert client.get("/api/me").json() == {"email": "ana@example.com", "local": False}


def test_the_session_cookie_cannot_be_read_by_scripts_on_the_page(tmp_path: Path) -> None:
    cookie = _client(tmp_path).post("/api/register", json=CREDENTIALS).headers["set-cookie"].lower()

    assert "httponly" in cookie
    assert "samesite=lax" in cookie
    assert "secure" not in cookie


def test_the_cookie_is_only_sent_over_https_when_the_server_is_told_to_be_secure(
    tmp_path: Path,
) -> None:
    cookie = (
        _client(tmp_path, secure=True).post("/api/register", json=CREDENTIALS).headers["set-cookie"]
    )

    assert "Secure" in cookie


@pytest.mark.parametrize(
    ("body", "status"),
    [
        ({"email": "not-an-email", "password": "correct horse battery"}, 422),
        ({"email": "ana@example.com", "password": "short"}, 422),
        ({"email": "ana@example.com", "local": False}, 422),
        ({"email": "ana@example.com", "password": "correct horse battery", "admin": True}, 422),
    ],
)
def test_registering_with_something_wrong_says_so(
    tmp_path: Path, body: dict[str, object], status: int
) -> None:
    assert _client(tmp_path).post("/api/register", json=body).status_code == status


def test_an_email_that_is_already_registered_is_refused(tmp_path: Path) -> None:
    client = _client(tmp_path)
    client.post("/api/register", json=CREDENTIALS)

    assert client.post("/api/register", json=CREDENTIALS).status_code == 409


def test_logging_in_signs_the_user_in(tmp_path: Path) -> None:
    _client(tmp_path).post("/api/register", json=CREDENTIALS)
    fresh = _client(tmp_path)

    response = fresh.post("/api/login", json=CREDENTIALS)

    assert response.status_code == 200
    assert fresh.get("/api/me").json() == {"email": "ana@example.com", "local": False}


def test_a_wrong_password_gets_a_vague_refusal(tmp_path: Path) -> None:
    client = _client(tmp_path)
    client.post("/api/register", json=CREDENTIALS)

    response = client.post("/api/login", json={**CREDENTIALS, "password": "wrong password!"})

    assert response.status_code == 401
    assert "ana@example.com" not in response.text


def test_too_many_wrong_passwords_are_told_to_wait(tmp_path: Path) -> None:
    client = _client(tmp_path)
    client.post("/api/register", json=CREDENTIALS)
    for _ in range(5):
        client.post("/api/login", json={**CREDENTIALS, "password": "wrong password!"})

    assert client.post("/api/login", json=CREDENTIALS).status_code == 429


def test_nobody_is_signed_in_without_a_session(tmp_path: Path) -> None:
    assert _client(tmp_path).get("/api/me").status_code == 401


def test_logging_out_ends_the_session(tmp_path: Path) -> None:
    client = _client(tmp_path)
    client.post("/api/register", json=CREDENTIALS)

    assert client.post("/api/logout").status_code == 204

    assert client.get("/api/me").status_code == 401


def test_logging_out_when_nobody_is_signed_in_is_not_an_error(tmp_path: Path) -> None:
    assert _client(tmp_path).post("/api/logout").status_code == 204


def test_a_signed_in_user_can_make_a_connector_token(tmp_path: Path) -> None:
    client = _client(tmp_path)
    client.post("/api/register", json=CREDENTIALS)

    response = client.post("/api/connector-token")

    assert response.status_code == 201
    assert len(response.json()["token"]) >= 43


def test_a_connector_token_needs_a_signed_in_user(tmp_path: Path) -> None:
    assert _client(tmp_path).post("/api/connector-token").status_code == 401


def test_the_page_may_call_the_server_with_its_cookie_from_an_allowed_origin(
    tmp_path: Path,
) -> None:
    response = _client(tmp_path).options(
        "/api/login",
        headers={
            "Origin": ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.headers["access-control-allow-origin"] == ORIGIN
    assert response.headers["access-control-allow-credentials"] == "true"


def test_a_page_from_anywhere_else_is_not_let_in(tmp_path: Path) -> None:
    response = _client(tmp_path).options(
        "/api/login",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )

    assert "access-control-allow-origin" not in response.headers
