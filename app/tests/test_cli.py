import io
from pathlib import Path

import pytest
from office_connector.cli import DEFAULT_AGENTS_DIR
from office_connector.orchestrator_mode import OrchestratorMode

from office_app.app_settings import AppSettings
from office_app.cli import main
from office_app.console import Console


def _web(tmp_path: Path) -> Path:
    web = tmp_path / "web"
    web.mkdir()
    (web / "index.html").write_text("<h1>office</h1>", encoding="utf-8")
    return web


class _Runner:
    def __init__(self, failure: BaseException | None = None) -> None:
        self.settings: AppSettings | None = None
        self.opened: list[str] = []
        self._failure = failure

    async def __call__(self, settings: AppSettings, console: Console, open_browser: object) -> None:
        self.settings = settings
        if self._failure is not None:
            raise self._failure


def _run(arguments: list[str], runner: _Runner) -> tuple[int, str, str]:
    out, err = io.StringIO(), io.StringIO()
    code = main(arguments, {}, out, err, runner=runner, open_browser=runner.opened.append)
    return code, out.getvalue(), err.getvalue()


def test_with_no_options_it_is_ready_to_run_here(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.chdir(tmp_path)
    runner = _Runner()

    code, _, _ = _run(["--web-dir", str(_web(tmp_path))], runner)

    settings = runner.settings
    assert code == 0 and settings is not None
    assert settings.port == 8000
    assert settings.workdir == tmp_path
    assert settings.home == Path.home() / ".office"
    assert settings.open_browser is True
    assert settings.orchestrator_mode is OrchestratorMode.DELEGATE
    assert settings.agents_dir == DEFAULT_AGENTS_DIR


def test_every_option_reaches_the_program(tmp_path: Path) -> None:
    runner = _Runner()
    web = _web(tmp_path)

    _run(
        [
            "--port",
            "9001",
            "--workdir",
            str(tmp_path),
            "--home",
            str(tmp_path / "h"),
            "--web-dir",
            str(web),
            "--claude-path",
            "/bin/claude",
            "--budget-usd",
            "2.5",
            "--orchestrator-mode",
            "chat",
            "--no-open",
            "--agents-dir",
            str(tmp_path / "agents"),
        ],
        runner,
    )

    settings = runner.settings
    assert settings is not None
    assert (settings.port, settings.claude_path, settings.budget_usd) == (9001, "/bin/claude", 2.5)
    assert settings.home == tmp_path / "h" and settings.web_dir == web
    assert settings.orchestrator_mode is OrchestratorMode.CHAT
    assert settings.open_browser is False
    assert settings.agents_dir == tmp_path / "agents"


@pytest.mark.parametrize("option", ["--budget-usd", "--port"])
@pytest.mark.parametrize("value", ["0", "-1"])
def test_a_port_or_a_cap_that_makes_no_sense_is_refused(option: str, value: str) -> None:
    with pytest.raises(SystemExit) as refused:
        _run([option, value], _Runner())

    assert refused.value.code == 2


def test_it_says_when_the_web_app_has_not_been_built(tmp_path: Path) -> None:
    runner = _Runner()

    code, _, err = _run(["--web-dir", str(tmp_path / "nothing")], runner)

    assert code == 1 and runner.settings is None
    assert "build-app" in err


def test_stopping_with_ctrl_c_is_a_normal_end(tmp_path: Path) -> None:
    code, _, err = _run(["--web-dir", str(_web(tmp_path))], _Runner(KeyboardInterrupt()))

    assert code == 0 and err == ""


def test_a_missing_claude_code_is_explained(tmp_path: Path) -> None:
    code, _, err = _run(
        ["--web-dir", str(_web(tmp_path))], _Runner(FileNotFoundError("/no/claude"))
    )

    assert code == 1
    assert "/no/claude" in err


def test_a_problem_starting_is_reported_without_a_trace(tmp_path: Path) -> None:
    code, _, err = _run(
        ["--web-dir", str(_web(tmp_path))], _Runner(RuntimeError("port 8000 is taken"))
    )

    assert code == 1
    assert "port 8000 is taken" in err
