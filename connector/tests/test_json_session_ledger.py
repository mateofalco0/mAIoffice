import json
from pathlib import Path

from office_connector.json_session_ledger import JsonSessionLedger


def test_an_agent_nobody_remembered_has_no_session(tmp_path: Path) -> None:
    assert JsonSessionLedger(tmp_path / "sessions.json", tmp_path).lookup("mailer") is None


def test_what_is_remembered_survives_a_restart(tmp_path: Path) -> None:
    file = tmp_path / "state" / "sessions.json"
    JsonSessionLedger(file, tmp_path).remember("mailer", "session-1")

    assert JsonSessionLedger(file, tmp_path).lookup("mailer") == "session-1"


def test_each_agent_keeps_its_own_session(tmp_path: Path) -> None:
    ledger = JsonSessionLedger(tmp_path / "sessions.json", tmp_path)
    ledger.remember("mailer", "session-1")
    ledger.remember("chelo", "session-2")

    assert (ledger.lookup("mailer"), ledger.lookup("chelo")) == ("session-1", "session-2")


def test_a_session_belongs_to_the_folder_it_was_started_in(tmp_path: Path) -> None:
    file = tmp_path / "sessions.json"
    JsonSessionLedger(file, tmp_path / "one").remember("mailer", "session-1")

    assert JsonSessionLedger(file, tmp_path / "two").lookup("mailer") is None


def test_forgetting_removes_only_that_agent(tmp_path: Path) -> None:
    ledger = JsonSessionLedger(tmp_path / "sessions.json", tmp_path)
    ledger.remember("mailer", "session-1")
    ledger.remember("chelo", "session-2")

    ledger.forget("mailer")

    assert (ledger.lookup("mailer"), ledger.lookup("chelo")) == (None, "session-2")


def test_forgetting_an_agent_that_was_never_remembered_does_nothing(tmp_path: Path) -> None:
    JsonSessionLedger(tmp_path / "sessions.json", tmp_path).forget("ghost")


def test_a_damaged_file_is_treated_as_empty_and_replaced_on_the_next_write(
    tmp_path: Path,
) -> None:
    file = tmp_path / "sessions.json"
    file.write_text("{ this is not json", encoding="utf-8")
    ledger = JsonSessionLedger(file, tmp_path)

    assert ledger.lookup("mailer") is None
    ledger.remember("mailer", "session-1")

    assert JsonSessionLedger(file, tmp_path).lookup("mailer") == "session-1"


def test_a_file_with_an_unexpected_shape_is_treated_as_empty(tmp_path: Path) -> None:
    file = tmp_path / "sessions.json"
    file.write_text('["not", "a", "mapping"]', encoding="utf-8")

    assert JsonSessionLedger(file, tmp_path).lookup("mailer") is None


def test_a_write_leaves_no_temporary_file_behind(tmp_path: Path) -> None:
    JsonSessionLedger(tmp_path / "sessions.json", tmp_path).remember("mailer", "session-1")

    assert [path.name for path in tmp_path.iterdir()] == ["sessions.json"]


def test_a_folder_entry_that_is_not_a_mapping_is_ignored(tmp_path: Path) -> None:
    file = tmp_path / "sessions.json"
    file.write_text('{"somewhere": "not a mapping"}', encoding="utf-8")

    assert JsonSessionLedger(file, tmp_path).lookup("mailer") is None


def test_a_session_id_that_is_not_text_is_ignored(tmp_path: Path) -> None:
    file = tmp_path / "sessions.json"
    file.write_text(
        json.dumps({str(tmp_path.resolve()): {"mailer": 5, "chelo": "ok"}}), encoding="utf-8"
    )
    ledger = JsonSessionLedger(file, tmp_path)

    assert (ledger.lookup("mailer"), ledger.lookup("chelo")) == (None, "ok")
