import runpy
import sys

import pytest

from office_app.entry_point import run


def test_the_command_runs_the_program_with_what_was_typed(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(sys, "argv", ["maioffice", "--help"])

    with pytest.raises(SystemExit) as finished:
        run()

    assert finished.value.code == 0


def test_running_the_package_as_a_module_does_the_same(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(sys, "argv", ["office_app", "--help"])

    with pytest.raises(SystemExit) as finished:
        runpy.run_module("office_app", run_name="__main__")

    assert finished.value.code == 0
