from pathlib import Path

from office_app.web_assets import find_web_dir


def test_a_folder_with_the_built_page_is_found(tmp_path: Path) -> None:
    (tmp_path / "index.html").write_text("<h1>office</h1>", encoding="utf-8")

    assert find_web_dir(tmp_path) == tmp_path


def test_a_folder_without_the_page_is_not_one(tmp_path: Path) -> None:
    assert find_web_dir(tmp_path) is None


def test_a_folder_that_does_not_exist_is_not_one() -> None:
    assert find_web_dir(Path("/no/such/folder")) is None


def test_without_a_choice_it_looks_for_the_page_packaged_with_the_program() -> None:
    packaged = find_web_dir(None)

    assert packaged is None or (packaged / "index.html").is_file()
