from pathlib import Path

import pytest
from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary

from office_connector.agent_already_exists_error import AgentAlreadyExistsError
from office_connector.agent_folder import AgentFolder


def _request(name: str = "mailer") -> AgentCreateRequested:
    return AgentCreateRequested(
        name=name, description="Writes email", model="sonnet", instructions="Draft emails."
    )


def test_creates_the_agent_file_and_the_folder_if_missing(tmp_path: Path) -> None:
    folder = tmp_path / "claude" / "agents"

    summary = AgentFolder(folder).create(_request())

    assert summary == AgentSummary(name="mailer", description="Writes email")
    assert "Draft emails." in (folder / "mailer.md").read_text(encoding="utf-8")


def test_never_overwrites_an_existing_agent(tmp_path: Path) -> None:
    catalog = AgentFolder(tmp_path)
    catalog.create(_request())
    original = (tmp_path / "mailer.md").read_text(encoding="utf-8")

    with pytest.raises(AgentAlreadyExistsError):
        catalog.create(_request())

    assert (tmp_path / "mailer.md").read_text(encoding="utf-8") == original


def test_refuses_a_name_that_an_agent_in_a_subfolder_already_has(tmp_path: Path) -> None:
    (tmp_path / "review").mkdir()
    (tmp_path / "review" / "other-file.md").write_text(
        "---\nname: mailer\ndescription: Already here\n---\n", encoding="utf-8"
    )

    with pytest.raises(AgentAlreadyExistsError):
        AgentFolder(tmp_path).create(_request())


def test_lists_agents_by_name_including_subfolders(tmp_path: Path) -> None:
    catalog = AgentFolder(tmp_path)
    catalog.create(_request("zeta"))
    catalog.create(_request("alpha"))
    (tmp_path / "team").mkdir()
    (tmp_path / "team" / "middle.md").write_text(
        "---\nname: middle\ndescription: In a subfolder\n---\n", encoding="utf-8"
    )

    assert [agent.name for agent in catalog.list_agents()] == ["alpha", "middle", "zeta"]


def test_skips_files_that_are_not_agents(tmp_path: Path) -> None:
    (tmp_path / "notes.txt").write_text("not an agent", encoding="utf-8")
    (tmp_path / "broken.md").write_text("no frontmatter", encoding="utf-8")

    assert AgentFolder(tmp_path).list_agents() == []


def test_a_folder_that_does_not_exist_has_no_agents(tmp_path: Path) -> None:
    assert AgentFolder(tmp_path / "missing").list_agents() == []


def test_a_folder_that_cannot_be_written_is_reported(tmp_path: Path) -> None:
    blocker = tmp_path / "agents"
    blocker.write_text("I am a file, not a folder", encoding="utf-8")

    with pytest.raises(OSError):
        AgentFolder(blocker).create(_request())


def test_a_file_that_appears_while_creating_is_not_overwritten(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "mailer.md").write_text("someone else wrote this", encoding="utf-8")
    # Makes the up-front check blind, as it is when another process creates the file just after.
    monkeypatch.setattr(AgentFolder, "list_agents", lambda self: [])

    with pytest.raises(AgentAlreadyExistsError):
        AgentFolder(tmp_path).create(_request())

    assert (tmp_path / "mailer.md").read_text(encoding="utf-8") == "someone else wrote this"
