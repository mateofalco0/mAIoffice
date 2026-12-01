import io
import runpy
import sys
from pathlib import Path

import pytest
from threaded_server import ThreadedServer
from websockets.asyncio.server import ServerConnection

from office_connector.cli import main

FAKE_CLAUDE = Path(__file__).parent / "fake_claude.py"
NOWHERE = "ws://127.0.0.1:1"


def _main(
    arguments: list[str], environ: dict[str, str] | None = None, *, token: bool = True
) -> tuple[int, str, str]:
    out, err = io.StringIO(), io.StringIO()
    given = {"OFFICE_CONNECTOR_TOKEN": "tok-123"} if token else {}
    code = main(arguments, {**given, **(environ or {})}, out, err)
    return code, out.getvalue(), err.getvalue()


def test_it_refuses_to_start_without_a_server_address() -> None:
    with pytest.raises(SystemExit) as refused:
        _main([])

    assert refused.value.code == 2


def test_it_reports_a_claude_that_is_not_installed(tmp_path: Path) -> None:
    code, _, err = _main(
        ["--server", NOWHERE, "--workdir", str(tmp_path), "--claude-path", "/no/such/claude"]
    )

    assert code == 1
    assert "/no/such/claude" in err


def test_it_reports_a_server_it_cannot_reach(tmp_path: Path) -> None:
    code, _, err = _main(
        ["--server", NOWHERE, "--workdir", str(tmp_path), "--claude-path", str(FAKE_CLAUDE)]
    )

    assert code == 1
    assert "server" in err.lower()


def test_the_server_address_can_come_from_the_environment(tmp_path: Path) -> None:
    code, _, err = _main(
        ["--workdir", str(tmp_path), "--claude-path", str(FAKE_CLAUDE)],
        {"OFFICE_SERVER_URL": NOWHERE},
    )

    assert code == 1
    assert "server" in err.lower()


def test_the_work_folder_defaults_to_where_it_was_started(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.chdir(tmp_path)

    code, _, err = _main(["--server", NOWHERE, "--claude-path", str(FAKE_CLAUDE)])

    assert code == 1
    assert "server" in err.lower()


def test_running_the_package_as_a_program_needs_a_server_address(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(sys, "argv", ["office_connector"])
    monkeypatch.delenv("OFFICE_SERVER_URL", raising=False)

    with pytest.raises(SystemExit) as refused:
        runpy.run_module("office_connector", run_name="__main__")

    assert refused.value.code == 2


def test_a_server_that_closes_normally_ends_the_connector_with_success(tmp_path: Path) -> None:
    async def hang_up(connection: ServerConnection) -> None:
        await connection.close()

    with ThreadedServer(hang_up) as server:
        code, _, err = _main(
            ["--server", server.url, "--workdir", str(tmp_path), "--claude-path", str(FAKE_CLAUDE)]
        )

    assert code == 0
    assert err == ""


def test_the_spending_cap_per_session_can_be_changed(tmp_path: Path) -> None:
    async def hang_up(connection: ServerConnection) -> None:
        await connection.close()

    with ThreadedServer(hang_up) as server:
        code, _, _ = _main(
            [
                "--server",
                server.url,
                "--workdir",
                str(tmp_path),
                "--claude-path",
                str(FAKE_CLAUDE),
                "--budget-usd",
                "0.5",
                "--permission-timeout",
                "30",
            ]
        )

    assert code == 0


@pytest.mark.parametrize("option", ["--budget-usd", "--permission-timeout"])
@pytest.mark.parametrize("amount", ["0", "-1"])
def test_a_cap_or_a_time_of_zero_or_less_is_refused(option: str, amount: str) -> None:
    with pytest.raises(SystemExit) as refused:
        _main(["--server", NOWHERE, option, amount])

    assert refused.value.code == 2


def test_an_unknown_orchestrator_mode_is_refused() -> None:
    with pytest.raises(SystemExit) as refused:
        _main(["--server", NOWHERE, "--orchestrator-mode", "root"])

    assert refused.value.code == 2


@pytest.mark.parametrize("mode", ["chat", "delegate"])
def test_both_orchestrator_modes_are_accepted(tmp_path: Path, mode: str) -> None:
    async def hang_up(connection: ServerConnection) -> None:
        await connection.close()

    with ThreadedServer(hang_up) as server:
        code, _, _ = _main(
            [
                "--server",
                server.url,
                "--workdir",
                str(tmp_path),
                "--claude-path",
                str(FAKE_CLAUDE),
                "--orchestrator-mode",
                mode,
            ]
        )

    assert code == 0


def test_the_folder_where_conversations_are_remembered_can_be_chosen(tmp_path: Path) -> None:
    async def hang_up(connection: ServerConnection) -> None:
        await connection.close()

    with ThreadedServer(hang_up) as server:
        code, _, _ = _main(
            [
                "--server",
                server.url,
                "--workdir",
                str(tmp_path),
                "--claude-path",
                str(FAKE_CLAUDE),
                "--state-dir",
                str(tmp_path / "state"),
            ]
        )

    assert code == 0


def test_it_refuses_to_start_without_a_connector_token() -> None:
    with pytest.raises(SystemExit) as refused:
        _main(["--server", NOWHERE], token=False)

    assert refused.value.code == 2


def test_the_token_can_be_given_as_an_argument(tmp_path: Path) -> None:
    async def hang_up(connection: ServerConnection) -> None:
        await connection.close()

    with ThreadedServer(hang_up) as server:
        code, _, _ = _main(
            [
                "--server",
                server.url,
                "--token",
                "tok-9",
                "--workdir",
                str(tmp_path),
                "--claude-path",
                str(FAKE_CLAUDE),
            ],
            token=False,
        )

    assert code == 0


def test_a_token_the_server_does_not_accept_is_explained(tmp_path: Path) -> None:
    async def turn_away(connection: ServerConnection) -> None:
        await connection.close(code=4401)

    with ThreadedServer(turn_away) as server:
        code, _, err = _main(
            ["--server", server.url, "--workdir", str(tmp_path), "--claude-path", str(FAKE_CLAUDE)]
        )

    assert code == 1
    assert "token" in err.lower()


def test_chelo_hands_work_to_the_agents_unless_told_to_only_chat() -> None:
    from office_connector.cli import DEFAULT_ORCHESTRATOR_MODE
    from office_connector.orchestrator_mode import OrchestratorMode

    assert DEFAULT_ORCHESTRATOR_MODE is OrchestratorMode.DELEGATE
