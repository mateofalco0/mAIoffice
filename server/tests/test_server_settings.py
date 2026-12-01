from pathlib import Path

from office_server.server_settings import ServerSettings


def test_without_any_configuration_it_is_ready_for_local_development() -> None:
    settings = ServerSettings.from_environment({})

    assert settings.database_path == Path.home() / ".office-server" / "office.db"
    assert "http://127.0.0.1:5173" in settings.allowed_origins
    assert settings.secure_cookies is False
    assert settings.session_days == 14


def test_every_setting_can_be_changed_from_the_environment() -> None:
    settings = ServerSettings.from_environment(
        {
            "OFFICE_DATABASE_PATH": "/data/office.db",
            "OFFICE_ALLOWED_ORIGINS": "https://office.example.com, https://other.example.com",
            "OFFICE_SECURE_COOKIES": "true",
            "OFFICE_SESSION_DAYS": "30",
        }
    )

    assert settings.database_path == Path("/data/office.db")
    assert settings.allowed_origins == frozenset(
        {"https://office.example.com", "https://other.example.com"}
    )
    assert settings.secure_cookies is True
    assert settings.session_days == 30


def test_secure_cookies_are_off_unless_clearly_turned_on() -> None:
    assert (
        ServerSettings.from_environment({"OFFICE_SECURE_COOKIES": "maybe"}).secure_cookies is False
    )
