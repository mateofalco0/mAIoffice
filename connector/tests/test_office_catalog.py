from pathlib import Path

import pytest
from fake_agent_settings import FakeAgentSettings
from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary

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

    summary = catalog.create(_request(sector=2, connectors=True, fresh_each_task=True))

    assert summary == AgentSummary(name="mailer", description="Writes email", sector=2)
    assert settings.lookup("mailer") == AgentSettings(
        sector=2, connectors=True, fresh_each_task=True
    )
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
    settings.remember("ghost", AgentSettings(sector=1, connectors=False, fresh_each_task=False))

    with pytest.raises(AgentNotFoundError):
        catalog.dismiss("ghost")

    assert settings.lookup("ghost") is not None
