import argparse
import asyncio
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import TextIO

from websockets.exceptions import WebSocketException

from office_connector.run_connector import run
from office_connector.settings import Settings
from office_connector.stream_console import StreamConsole

SERVER_ENV_VAR = "OFFICE_SERVER_URL"
DEFAULT_CLAUDE_PATH = "claude"
# Where Claude Code looks for agents available in every project.
DEFAULT_AGENTS_DIR = Path.home() / ".claude" / "agents"
# Each agent session stops by itself once Claude Code estimates it has spent this much.
DEFAULT_BUDGET_USD = 1.0
FAILURE_EXIT_CODE = 1


def main(argv: Sequence[str], environ: Mapping[str, str], stdout: TextIO, stderr: TextIO) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)
    server_url = args.server or environ.get(SERVER_ENV_VAR)
    if not server_url:
        parser.error(f"give the server address with --server or {SERVER_ENV_VAR}")
    settings = Settings(
        server_url, args.workdir, args.claude_path, args.agents_dir, args.budget_usd
    )
    try:
        asyncio.run(run(settings, StreamConsole(stdout)))
    except FileNotFoundError as error:
        stderr.write(f"error: Claude Code was not found: {error}\n")
        return FAILURE_EXIT_CODE
    except (OSError, WebSocketException) as error:
        stderr.write(f"error: could not keep the connection to the server: {error}\n")
        return FAILURE_EXIT_CODE
    return 0


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="office-connector",
        description="Connects Claude Code on this machine to the Office web app.",
    )
    parser.add_argument(
        "--server", help=f"server address, such as ws://host:port ({SERVER_ENV_VAR})"
    )
    parser.add_argument("--workdir", type=Path, default=Path.cwd(), help="folder Claude works in")
    parser.add_argument("--claude-path", default=DEFAULT_CLAUDE_PATH, help="the claude executable")
    parser.add_argument(
        "--agents-dir", type=Path, default=DEFAULT_AGENTS_DIR, help="folder the agents are saved in"
    )
    parser.add_argument(
        "--budget-usd",
        type=_positive_amount,
        default=DEFAULT_BUDGET_USD,
        help="spending cap for each agent session, in US dollars",
    )
    return parser


def _positive_amount(text: str) -> float:
    amount = float(text)
    if amount <= 0:
        raise argparse.ArgumentTypeError("the spending cap must be more than zero")
    return amount
