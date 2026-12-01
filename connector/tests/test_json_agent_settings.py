import json
from pathlib import Path

import pytest

from office_connector.agent_settings import AgentSettings
from office_connector.json_agent_settings import JsonAgentSettings

INBOX = AgentSettings(sector=2, connectors=("gmail", "google-sheets"))


def test_an_agent_nobody_has_set_up_has_no_settings(tmp_path: Path) -> None:
    store = JsonAgentSettings(tmp_path / "agents.json")

    assert store.lookup("ghost") is None
    assert store.everyone() == {}


def test_settings_are_kept_between_runs(tmp_path: Path) -> None:
    path = tmp_path / "state" / "agents.json"
    JsonAgentSettings(path).remember("inbox", INBOX)

    assert JsonAgentSettings(path).lookup("inbox") == INBOX


def test_everyone_lists_every_agent_with_settings(tmp_path: Path) -> None:
    store = JsonAgentSettings(tmp_path / "agents.json")
    store.remember("inbox", INBOX)
    store.remember("builder", AgentSettings(sector=0, connectors=()))

    assert sorted(store.everyone()) == ["builder", "inbox"]


def test_forgetting_an_agent_removes_only_that_agent(tmp_path: Path) -> None:
    store = JsonAgentSettings(tmp_path / "agents.json")
    store.remember("inbox", INBOX)
    store.remember("builder", INBOX)

    store.forget("inbox")

    assert sorted(store.everyone()) == ["builder"]


def test_forgetting_an_agent_with_no_settings_writes_nothing(tmp_path: Path) -> None:
    path = tmp_path / "agents.json"

    JsonAgentSettings(path).forget("ghost")

    assert not path.exists()


@pytest.mark.parametrize(
    "content",
    [
        "not json",
        "[]",
        '{"agents": []}',
        '{"agents": {"a": "x"}}',
        '{"agents": {"a": {"sector": 9}}}',
        '{"agents": {"a": {"sector": 1, "connectors": "yes"}}}',
        '{"agents": {"a": {"sector": 1, "connectors": ["slack"]}}}',
        '{"agents": {"a": {"sector": 1, "connectors": [1]}}}',
    ],
)
def test_a_damaged_file_means_starting_fresh_not_failing(tmp_path: Path, content: str) -> None:
    path = tmp_path / "agents.json"
    path.write_text(content, encoding="utf-8")

    assert JsonAgentSettings(path).everyone() == {}


def test_one_bad_entry_does_not_lose_the_good_ones(tmp_path: Path) -> None:
    path = tmp_path / "agents.json"
    path.write_text(
        json.dumps(
            {
                "agents": {
                    "good": {"sector": 1, "connectors": ["gmail"]},
                    "bad": {"sector": "one"},
                }
            }
        ),
        encoding="utf-8",
    )

    assert list(JsonAgentSettings(path).everyone()) == ["good"]


def test_a_crash_while_writing_never_leaves_half_a_file(tmp_path: Path) -> None:
    path = tmp_path / "agents.json"
    JsonAgentSettings(path).remember("inbox", INBOX)

    assert sorted(tmp_path.iterdir()) == [path]


def test_an_old_file_that_said_yes_to_connected_apps_gives_the_agent_every_app(
    tmp_path: Path,
) -> None:
    path = tmp_path / "agents.json"
    path.write_text('{"agents": {"old": {"sector": 3, "connectors": true}}}', encoding="utf-8")

    settings = JsonAgentSettings(path).lookup("old")

    assert settings == AgentSettings(
        sector=3, connectors=("gmail", "google-drive", "google-docs", "google-sheets")
    )


def test_an_old_file_that_said_no_to_connected_apps_gives_the_agent_none(tmp_path: Path) -> None:
    path = tmp_path / "agents.json"
    path.write_text('{"agents": {"old": {"sector": 1, "connectors": false}}}', encoding="utf-8")

    assert JsonAgentSettings(path).lookup("old") == AgentSettings(sector=1, connectors=())
