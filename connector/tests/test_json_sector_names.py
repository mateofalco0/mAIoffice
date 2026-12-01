from pathlib import Path

import pytest

from office_connector.json_sector_names import DEFAULT_SECTOR_NAMES, JsonSectorNames


def test_the_four_rooms_come_named_from_the_start(tmp_path: Path) -> None:
    names = JsonSectorNames(tmp_path / "sectors.json").names()

    assert names == DEFAULT_SECTOR_NAMES
    assert len(names) == 4


def test_a_room_can_be_renamed_and_the_others_stay(tmp_path: Path) -> None:
    store = JsonSectorNames(tmp_path / "sectors.json")

    store.rename(1, "Marketing")

    assert store.names() == (DEFAULT_SECTOR_NAMES[0], "Marketing", *DEFAULT_SECTOR_NAMES[2:])


def test_names_are_kept_between_runs(tmp_path: Path) -> None:
    path = tmp_path / "state" / "sectors.json"
    JsonSectorNames(path).rename(3, "Sales")

    assert JsonSectorNames(path).names()[3] == "Sales"


@pytest.mark.parametrize("content", ["not json", "{}", '{"names": "x"}', '{"names": [1, 2, 3, 4]}'])
def test_a_damaged_file_means_the_default_names(tmp_path: Path, content: str) -> None:
    path = tmp_path / "sectors.json"
    path.write_text(content, encoding="utf-8")

    assert JsonSectorNames(path).names() == DEFAULT_SECTOR_NAMES


def test_a_file_with_fewer_names_keeps_them_and_fills_in_the_rest(tmp_path: Path) -> None:
    path = tmp_path / "sectors.json"
    path.write_text('{"names": ["Only"]}', encoding="utf-8")

    assert JsonSectorNames(path).names() == ("Only", *DEFAULT_SECTOR_NAMES[1:])
