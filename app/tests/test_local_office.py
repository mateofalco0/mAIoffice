import asyncio
import contextlib
import http.client
import json
import os
import signal
import socket
import stat
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

import pytest
from office_connector.local_port import find_free_port
from office_connector.orchestrator_mode import OrchestratorMode
from websockets.asyncio.client import connect

from office_app.app_settings import AppSettings
from office_app.local_office import run_office, stop_on_signals, until_one_ends

FAKE_CLAUDE = Path(__file__).parent / "fake_claude.py"
TIMEOUT_SECONDS = 40


class _Console:
    def __init__(self) -> None:
        self.lines: list[str] = []

    def show(self, text: str) -> None:
        self.lines.append(text)


def _settings(
    tmp_path: Path, port: int, *, claude_path: str = str(FAKE_CLAUDE), open_browser: bool = True
) -> AppSettings:
    web = tmp_path / "web"
    web.mkdir(exist_ok=True)
    (web / "index.html").write_text("<h1>the office</h1>", encoding="utf-8")
    return AppSettings(
        port=port,
        home=tmp_path / "home",
        workdir=tmp_path,
        web_dir=web,
        agents_dir=tmp_path / "agents",
        claude_path=claude_path,
        orchestrator_mode=OrchestratorMode.CHAT,
        budget_usd=1.0,
        open_browser=open_browser,
    )


def _get(port: int, path: str, cookie: str | None = None) -> tuple[int, dict[str, str], str]:
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    connection.request("GET", path, headers={"Cookie": cookie} if cookie else {})
    response = connection.getresponse()
    headers = {name.lower(): value for name, value in response.getheaders()}
    return response.status, headers, response.read().decode("utf-8")


async def _start(settings: AppSettings) -> tuple[asyncio.Task[None], list[str], _Console]:
    opened: list[str] = []
    console = _Console()
    task = asyncio.create_task(run_office(settings, console, opened.append))
    for _ in range(400):
        if opened or task.done():
            break
        await asyncio.sleep(0.05)
    return task, opened, console


async def _stop(task: asyncio.Task[None]) -> None:
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await task


async def _sign_in(port: int, link: str) -> str:
    parts = urlsplit(link)
    status, headers, _ = await asyncio.to_thread(_get, port, f"{parts.path}?{parts.query}")
    assert status == 303
    return headers["set-cookie"].split(";")[0]


def test_everything_starts_from_one_call_and_the_person_gets_in_with_the_link(
    tmp_path: Path,
) -> None:
    async def scenario() -> None:
        port = find_free_port()
        task, opened, console = await _start(_settings(tmp_path, port))
        try:
            assert opened and f":{port}/api/local-login?key=" in opened[0]
            assert any(opened[0] in line for line in console.lines)

            cookie = await _sign_in(port, opened[0])
            _, _, me = await asyncio.to_thread(_get, port, "/api/me", cookie)
            _, _, page = await asyncio.to_thread(_get, port, "/")

            assert json.loads(me) == {"email": "local@office.local", "local": True}
            assert "the office" in page
        finally:
            await _stop(task)

    asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))


def test_a_message_goes_from_the_page_through_the_connector_to_claude_and_back(
    tmp_path: Path,
) -> None:
    async def scenario() -> list[str]:
        port = find_free_port()
        task, opened, _ = await _start(_settings(tmp_path, port))
        try:
            cookie = await _sign_in(port, opened[0])
            headers = {"Cookie": cookie, "Origin": f"http://127.0.0.1:{port}"}
            async with connect(
                f"ws://127.0.0.1:{port}/ws/browser", additional_headers=headers
            ) as page:
                seen: list[str] = []
                for _ in range(100):
                    message = json.loads(await page.recv())
                    seen.append(
                        message["type"] + ":" + str(message.get("online", message.get("text", "")))
                    )
                    if message == {"type": "connector_status_changed", "online": True}:
                        break
                await page.send(
                    json.dumps({"type": "chat_message_sent", "agent_id": "chelo", "text": "hi"})
                )
                for _ in range(100):
                    message = json.loads(await page.recv())
                    seen.append(
                        message["type"] + ":" + str(message.get("text", message.get("status", "")))
                    )
                    if message["type"] == "agent_replied":
                        break
                return seen
        finally:
            await _stop(task)

    seen = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert "connector_status_changed:True" in seen
    assert "agent_replied:echo: hi" in seen


def test_the_same_link_works_every_time_so_it_can_be_bookmarked(tmp_path: Path) -> None:
    async def run_once() -> str:
        port = find_free_port()
        task, opened, _ = await _start(_settings(tmp_path, port))
        await _stop(task)
        return urlsplit(opened[0]).query

    first = asyncio.run(asyncio.wait_for(run_once(), TIMEOUT_SECONDS))
    second = asyncio.run(asyncio.wait_for(run_once(), TIMEOUT_SECONDS))

    assert first == second


def test_the_keys_are_kept_where_only_the_owner_can_read_them(tmp_path: Path) -> None:
    async def scenario() -> None:
        task, _, _ = await _start(_settings(tmp_path, find_free_port()))
        await _stop(task)

    asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert stat.S_IMODE((tmp_path / "home" / "local.json").stat().st_mode) == 0o600


def test_losing_the_database_does_not_stop_it_from_starting_again(tmp_path: Path) -> None:
    async def run_once() -> list[str]:
        port = find_free_port()
        task, opened, _ = await _start(_settings(tmp_path, port))
        try:
            await _sign_in(port, opened[0])
            return opened
        finally:
            await _stop(task)

    asyncio.run(asyncio.wait_for(run_once(), TIMEOUT_SECONDS))
    (tmp_path / "home" / "office.db").unlink()

    assert asyncio.run(asyncio.wait_for(run_once(), TIMEOUT_SECONDS))


def test_a_missing_claude_code_stops_it_before_anything_starts(tmp_path: Path) -> None:
    async def scenario() -> None:
        await run_office(
            _settings(tmp_path, find_free_port(), claude_path="/no/such/claude"),
            _Console(),
            lambda _: None,
        )

    with pytest.raises(FileNotFoundError):
        asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))


def test_a_port_that_is_taken_is_explained(tmp_path: Path) -> None:
    async def scenario(port: int) -> None:
        await run_office(_settings(tmp_path, port), _Console(), lambda _: None)

    with socket.socket() as occupied:
        occupied.bind(("127.0.0.1", 0))
        occupied.listen()
        port = occupied.getsockname()[1]

        with pytest.raises(RuntimeError, match=str(port)):
            asyncio.run(asyncio.wait_for(scenario(port), TIMEOUT_SECONDS))


def test_the_browser_is_left_alone_when_asked_not_to_open_it(tmp_path: Path) -> None:
    async def scenario() -> list[str]:
        port = find_free_port()
        opened: list[str] = []
        console = _Console()
        task = asyncio.create_task(
            run_office(_settings(tmp_path, port, open_browser=False), console, opened.append)
        )
        for _ in range(400):
            if any("local-login" in line for line in console.lines) or task.done():
                break
            await asyncio.sleep(0.05)
        await _stop(task)
        return opened

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == []


def test_the_program_ends_when_one_of_its_parts_stops_and_says_why() -> None:
    async def scenario() -> None:
        async def breaks() -> None:
            raise RuntimeError("the connector broke")

        async def keeps_going() -> None:
            await asyncio.sleep(60)

        failing, running = asyncio.create_task(breaks()), asyncio.create_task(keeps_going())
        try:
            await until_one_ends(failing, running)
        finally:
            await _stop(running)

    with pytest.raises(RuntimeError, match="the connector broke"):
        asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))


def test_a_part_that_stops_without_a_problem_still_ends_the_program() -> None:
    async def scenario() -> None:
        async def finishes() -> None:
            return None

        async def keeps_going() -> None:
            await asyncio.sleep(60)

        done, running = asyncio.create_task(finishes()), asyncio.create_task(keeps_going())
        try:
            await until_one_ends(done, running)
        finally:
            await _stop(running)

    asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))


@pytest.mark.parametrize("stop_signal", [signal.SIGINT, signal.SIGTERM])
def test_ctrl_c_or_a_plain_kill_closes_everything_even_in_the_middle_of_a_conversation(
    tmp_path: Path, stop_signal: signal.Signals
) -> None:
    async def scenario() -> tuple[bool, bool]:
        port = find_free_port()
        task, opened, _ = await _start(_settings(tmp_path, port))
        cookie = await _sign_in(port, opened[0])
        headers = {"Cookie": cookie, "Origin": f"http://127.0.0.1:{port}"}
        async with connect(f"ws://127.0.0.1:{port}/ws/browser", additional_headers=headers) as page:
            for _ in range(100):
                if json.loads(await page.recv()) == {
                    "type": "connector_status_changed",
                    "online": True,
                }:
                    break
            await page.send(
                json.dumps({"type": "chat_message_sent", "agent_id": "chelo", "text": "hi"})
            )
            for _ in range(100):
                if json.loads(await page.recv())["type"] == "agent_replied":
                    break
            # Claude now has a running session, which is what used to be left behind.
            os.kill(os.getpid(), stop_signal)
            await asyncio.wait_for(task, 20)
        # Nobody listening any more means connecting is refused.
        with (
            pytest.raises(ConnectionRefusedError),
            socket.create_connection(("127.0.0.1", port), 1),
        ):
            pass
        port_is_free = True
        return task.exception() is None, port_is_free

    ended_cleanly, port_is_free = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))
    leftovers = subprocess.run(["pgrep", "-f", str(FAKE_CLAUDE)], capture_output=True, check=False)

    assert ended_cleanly
    assert port_is_free
    assert leftovers.returncode == 1


def test_a_system_that_cannot_catch_signals_keeps_its_default_behaviour(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def scenario() -> list[signal.Signals]:
        def unsupported(*_: object) -> None:
            raise NotImplementedError

        monkeypatch.setattr(asyncio.get_running_loop(), "add_signal_handler", unsupported)
        return stop_on_signals(asyncio.Event())

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == []


def test_the_stop_signals_are_caught_and_can_be_let_go_again() -> None:
    async def scenario() -> tuple[bool, list[bool]]:
        stop = asyncio.Event()
        installed = stop_on_signals(stop)
        os.kill(os.getpid(), signal.SIGTERM)
        await asyncio.wait_for(stop.wait(), 5)
        loop = asyncio.get_running_loop()
        return stop.is_set(), [loop.remove_signal_handler(caught) for caught in installed]

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == (True, [True, True])
