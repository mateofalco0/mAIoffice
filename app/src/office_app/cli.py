import argparse
import asyncio
import webbrowser
from collections.abc import Awaitable, Callable, Mapping, Sequence
from pathlib import Path
from typing import TextIO

from office_connector.cli import (
    DEFAULT_AGENTS_DIR,
    DEFAULT_BUDGET_USD,
    DEFAULT_ORCHESTRATOR_MODE,
)
from office_connector.orchestrator_mode import OrchestratorMode
from office_connector.stream_console import StreamConsole

from office_app.app_settings import AppSettings
from office_app.console import Console
from office_app.local_office import run_office
from office_app.web_assets import find_web_dir

HOME_ENV_VAR = "OFFICE_HOME"
DEFAULT_PORT = 8000
MAX_PORT = 65535
FAILURE_EXIT_CODE = 1

Runner = Callable[[AppSettings, Console, Callable[[str], object]], Awaitable[None]]


def main(
    argv: Sequence[str],
    environ: Mapping[str, str],
    stdout: TextIO,
    stderr: TextIO,
    *,
    runner: Runner = run_office,
    open_browser: Callable[[str], object] = webbrowser.open,
) -> int:
    args = _build_parser(environ).parse_args(argv)
    web_dir = find_web_dir(args.web_dir)
    if web_dir is None:
        stderr.write(
            "error: the web app has not been built. Run scripts/build-app.sh first, "
            "or point --web-dir at a built copy.\n"
        )
        return FAILURE_EXIT_CODE
    settings = AppSettings(
        port=args.port,
        home=args.home,
        workdir=args.workdir,
        web_dir=web_dir,
        agents_dir=args.agents_dir,
        claude_path=args.claude_path,
        orchestrator_mode=args.orchestrator_mode,
        budget_usd=args.budget_usd,
        open_browser=not args.no_open,
    )
    try:
        asyncio.run(runner(settings, StreamConsole(stdout), open_browser))
    except KeyboardInterrupt:
        return 0
    except FileNotFoundError as error:
        stderr.write(f"error: Claude Code was not found: {error}\n")
        return FAILURE_EXIT_CODE
    except RuntimeError as error:
        stderr.write(f"error: {error}\n")
        return FAILURE_EXIT_CODE
    return 0


def _build_parser(environ: Mapping[str, str]) -> argparse.ArgumentParser:
    default_home = Path(environ.get(HOME_ENV_VAR, str(Path.home() / ".office")))
    parser = argparse.ArgumentParser(
        prog="maioffice",
        description="Office on your own computer: your Claude Code agents in a pixel-art office.",
    )
    parser.add_argument("--port", type=_port, default=DEFAULT_PORT, help="port to listen on")
    parser.add_argument("--workdir", type=Path, default=Path.cwd(), help="folder Claude works in")
    parser.add_argument(
        "--home",
        type=Path,
        default=default_home,
        help=f"where Office keeps its data ({HOME_ENV_VAR})",
    )
    parser.add_argument("--web-dir", type=Path, default=None, help="a built copy of the web app")
    parser.add_argument(
        "--agents-dir", type=Path, default=DEFAULT_AGENTS_DIR, help="folder the agents are saved in"
    )
    parser.add_argument("--claude-path", default="claude", help="the claude executable")
    parser.add_argument(
        "--budget-usd",
        type=_positive_number,
        default=DEFAULT_BUDGET_USD,
        help="spending cap for each agent session, in US dollars",
    )
    parser.add_argument(
        "--orchestrator-mode",
        type=OrchestratorMode,
        choices=list(OrchestratorMode),
        default=DEFAULT_ORCHESTRATOR_MODE,
        help="delegate: chelo hands work to your agents; chat: chelo only talks",
    )
    parser.add_argument("--no-open", action="store_true", help="do not open the browser")
    return parser


def _port(text: str) -> int:
    port = int(text)
    if not 0 < port <= MAX_PORT:
        raise argparse.ArgumentTypeError(f"the port must be between 1 and {MAX_PORT}")
    return port


def _positive_number(text: str) -> float:
    number = float(text)
    if number <= 0:
        raise argparse.ArgumentTypeError("the value must be more than zero")
    return number
