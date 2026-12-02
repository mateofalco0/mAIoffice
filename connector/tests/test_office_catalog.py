from pathlib import Path

import pytest
from fake_agent_settings import FakeAgentSettings
from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary
from office_protocol.agent_update_requested import AgentUpdateRequested

from office_connector.agent_already_exists_error import AgentAlreadyExistsError
from office_connector.agent_folder import AgentFolder
from office_connector.agent_not_found_error import AgentNotFoundError
from office_connector.agent_settings import AgentSettings
from office_connector.office_catalog import MAX_AGENTS_PER_SECTOR, OfficeCatalog
from office_connector.sector_full_error import SectorFullError


def _request(name: str = "mailer", sector: int = 0, **extra: object) -> AgentCreateRequested:
    return AgentCreateRequested.model_validate(
        {
            "name": name,
            "description": "Writes email",
            "model": "sonnet",
            "instructions": "Draft emails.",
            "sector": sector,
            **extra,
        }
    )


def _catalog(tmp_path: Path) -> tuple[OfficeCatalog, FakeAgentSettings]:
    settings = FakeAgentSettings()
    return OfficeCatalog(AgentFolder(tmp_path), settings), settings


def test_a_created_agent_is_placed_in_its_sector_and_remembers_its_settings(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)

    summary = catalog.create(_request(sector=2, connectors=["gmail", "google-docs"]))

    assert summary == AgentSummary(
        name="mailer",
        description="Writes email",
        model="sonnet",
        instructions="Draft emails.",
        sector=2,
        connectors=("gmail", "google-docs"),
    )
    assert settings.lookup("mailer") == AgentSettings(sector=2, connectors=("gmail", "google-docs"))
    assert (tmp_path / "mailer.md").exists()


def test_the_list_says_where_each_agent_works_and_unplaced_ones_are_in_the_first_sector(
    tmp_path: Path,
) -> None:
    catalog, _ = _catalog(tmp_path)
    catalog.create(_request("placed", sector=3))
    (tmp_path / "by-hand.md").write_text(
        "---\nname: by-hand\ndescription: Written by hand\n---\n", encoding="utf-8"
    )

    sectors = {agent.name: agent.sector for agent in catalog.list_agents()}

    assert sectors == {"by-hand": 0, "placed": 3}


def test_a_room_holds_only_so_many_agents(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)
    for index in range(MAX_AGENTS_PER_SECTOR):
        catalog.create(_request(f"agent-{index}", sector=1))

    with pytest.raises(SectorFullError):
        catalog.create(_request("one-too-many", sector=1))

    assert not (tmp_path / "one-too-many.md").exists()
    assert settings.lookup("one-too-many") is None


def test_other_rooms_are_not_full_because_one_is(tmp_path: Path) -> None:
    catalog, _ = _catalog(tmp_path)
    for index in range(MAX_AGENTS_PER_SECTOR):
        catalog.create(_request(f"agent-{index}", sector=1))

    assert catalog.create(_request("elsewhere", sector=2)).sector == 2


def test_agents_nobody_placed_count_toward_the_first_sector(tmp_path: Path) -> None:
    catalog, _ = _catalog(tmp_path)
    for index in range(MAX_AGENTS_PER_SECTOR):
        (tmp_path / f"hand-{index}.md").write_text(
            f"---\nname: hand-{index}\ndescription: By hand\n---\n", encoding="utf-8"
        )

    with pytest.raises(SectorFullError):
        catalog.create(_request("newcomer", sector=0))


def test_a_name_that_is_taken_is_refused_and_leaves_no_settings(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)
    catalog.create(_request(sector=0))
    settings.forget("mailer")

    with pytest.raises(AgentAlreadyExistsError):
        catalog.create(_request(sector=1))

    assert settings.lookup("mailer") is None


def test_dismissing_an_agent_deletes_its_file_and_forgets_its_settings(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)
    catalog.create(_request())

    catalog.dismiss("mailer")

    assert not (tmp_path / "mailer.md").exists()
    assert settings.lookup("mailer") is None


def test_dismissing_an_agent_that_does_not_exist_changes_nothing(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)
    settings.remember("ghost", AgentSettings(sector=1, connectors=()))

    with pytest.raises(AgentNotFoundError):
        catalog.dismiss("ghost")

    assert settings.lookup("ghost") is not None


def _teaching(name: str = "mailer", sector: int = 0, **extra: object) -> AgentUpdateRequested:
    return AgentUpdateRequested.model_validate(
        {
            "name": name,
            "description": "Writes better email",
            "model": "haiku",
            "instructions": "Draft short emails.",
            "sector": sector,
            **extra,
        }
    )


def test_teaching_an_agent_changes_its_file_and_what_is_remembered_about_it(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)
    catalog.create(_request(sector=0))

    summary = catalog.update(_teaching(sector=2, connectors=["gmail"]))

    assert summary.sector == 2 and summary.connectors == ("gmail",)
    assert settings.lookup("mailer") == AgentSettings(sector=2, connectors=("gmail",))
    assert "Draft short emails." in (tmp_path / "mailer.md").read_text(encoding="utf-8")


def test_the_list_says_which_connected_apps_each_agent_has(tmp_path: Path) -> None:
    catalog, _ = _catalog(tmp_path)
    catalog.create(_request(connectors=["google-drive"]))

    [agent] = catalog.list_agents()

    assert agent.connectors == ("google-drive",)


def test_an_agent_can_stay_in_its_own_full_sector_when_it_is_taught(tmp_path: Path) -> None:
    catalog, _ = _catalog(tmp_path)
    for index in range(MAX_AGENTS_PER_SECTOR):
        catalog.create(_request(f"agent-{index}", sector=1))

    summary = catalog.update(_teaching("agent-0", sector=1))

    assert summary.sector == 1


def test_an_agent_cannot_be_moved_into_a_full_sector(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)
    for index in range(MAX_AGENTS_PER_SECTOR):
        catalog.create(_request(f"agent-{index}", sector=1))
    catalog.create(_request("outsider", sector=0))

    with pytest.raises(SectorFullError):
        catalog.update(_teaching("outsider", sector=1))

    assert settings.lookup("outsider") == AgentSettings(sector=0, connectors=())
    assert "Draft emails." in (tmp_path / "outsider.md").read_text(encoding="utf-8")


def test_teaching_an_agent_that_does_not_exist_changes_nothing(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)

    with pytest.raises(AgentNotFoundError):
        catalog.update(_teaching("ghost"))

    assert settings.lookup("ghost") is None


def test_moving_an_agent_changes_its_sector_and_keeps_its_apps(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)
    catalog.create(_request(sector=0, connectors=["gmail"]))

    summary = catalog.move("mailer", 3)

    assert (summary.name, summary.sector, summary.connectors) == ("mailer", 3, ("gmail",))
    assert settings.lookup("mailer") == AgentSettings(sector=3, connectors=("gmail",))


def test_moving_an_agent_leaves_its_file_exactly_as_it_was(tmp_path: Path) -> None:
    catalog, _ = _catalog(tmp_path)
    by_hand = "---\nname: by-hand\ndescription: Written by hand\ncolor: green\n---\nWork.\n"
    (tmp_path / "by-hand.md").write_text(by_hand, encoding="utf-8")

    catalog.move("by-hand", 2)

    assert (tmp_path / "by-hand.md").read_text(encoding="utf-8") == by_hand


def test_moving_an_agent_that_does_not_exist_is_refused(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)

    with pytest.raises(AgentNotFoundError):
        catalog.move("ghost", 1)

    assert settings.lookup("ghost") is None


def test_a_move_into_a_full_sector_is_refused_and_nothing_changes(tmp_path: Path) -> None:
    catalog, settings = _catalog(tmp_path)
    for index in range(MAX_AGENTS_PER_SECTOR):
        catalog.create(_request(f"agent-{index}", sector=1))
    catalog.create(_request(sector=0))

    with pytest.raises(SectorFullError):
        catalog.move("mailer", 1)

    assert settings.lookup("mailer") == AgentSettings(sector=0, connectors=())


def test_an_agent_may_be_moved_to_the_full_sector_it_is_already_in(tmp_path: Path) -> None:
    catalog, _ = _catalog(tmp_path)
    for index in range(MAX_AGENTS_PER_SECTOR):
        catalog.create(_request(f"agent-{index}", sector=1))

    assert catalog.move("agent-0", 1).sector == 1
