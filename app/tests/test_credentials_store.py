import json
import stat
from pathlib import Path

from office_app.credentials_store import CredentialsStore
from office_app.local_credentials import LocalCredentials

CREDENTIALS = LocalCredentials(key="the-local-key", connector_token="the-connector-token")


def test_nothing_is_remembered_before_the_first_run(tmp_path: Path) -> None:
    assert CredentialsStore(tmp_path / "local.json").load() is None


def test_what_is_saved_comes_back_after_a_restart(tmp_path: Path) -> None:
    file = tmp_path / "home" / "local.json"
    CredentialsStore(file).save(CREDENTIALS)

    assert CredentialsStore(file).load() == CREDENTIALS


def test_only_the_owner_can_read_the_file_that_holds_the_keys(tmp_path: Path) -> None:
    file = tmp_path / "local.json"
    CredentialsStore(file).save(CREDENTIALS)

    assert stat.S_IMODE(file.stat().st_mode) == 0o600


def test_a_damaged_file_is_treated_as_nothing_saved(tmp_path: Path) -> None:
    file = tmp_path / "local.json"
    file.write_text("{ not json", encoding="utf-8")

    assert CredentialsStore(file).load() is None


def test_a_file_with_the_wrong_shape_is_treated_as_nothing_saved(tmp_path: Path) -> None:
    file = tmp_path / "local.json"
    for content in [
        '["list"]',
        json.dumps({"key": "only the key"}),
        json.dumps({"key": 1, "connector_token": 2}),
    ]:
        file.write_text(content, encoding="utf-8")

        assert CredentialsStore(file).load() is None


def test_saving_leaves_no_temporary_file_behind(tmp_path: Path) -> None:
    CredentialsStore(tmp_path / "local.json").save(CREDENTIALS)

    assert [path.name for path in tmp_path.iterdir()] == ["local.json"]
