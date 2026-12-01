import argparse
import asyncio
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import TextIO

from websockets.exceptions import WebSocketException

from office_connector.orchestrator_mode import OrchestratorMode
from office_connector.run_connector import run
from office_connector.settings import Settings
from office_connector.stream_console import StreamConsole
from office_connector.token_rejected_error import TokenRejectedError

SERVER_ENV_VAR = "OFFICE_SERVER_URL"
TOKEN_ENV_VAR = "OFFICE_CONNECTOR_TOKEN"
# Only the account's owner holds the token, so chelo may hand work to their agents.
DEFAULT_ORCHESTRATOR_MODE = OrchestratorMode.DELEGATE
DEFAULT_CLAUDE_PATH = "claude"
# Where Claude Code looks for agents available in every project.
DEFAULT_AGENTS_DIR = Path.home() / ".claude" / "agents"
# Each agent session stops by itself once Claude Code estimates it has spent this much.
# Where the connector keeps what it must remember between runs, such as each agent's conversation.
DEFAULT_STATE_DIR = Path.home() / ".office-connector"
DEFAULT_BUDGET_USD = 1.0
# How long the user has to answer a permission request before it counts as a no.
DEFAULT_PERMISSION_TIMEOUT_SECONDS = 120.0
FAILURE_EXIT_CODE = 1


def main(argv: Sequence[str], environ: Mapping[str, str], stdout: TextIO, stderr: TextIO) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)
    server_url = args.server or environ.get(SERVER_ENV_VAR)
    if not server_url:
        parser.error(f"give the server address with --server or {SERVER_ENV_VAR}")
    token = args.token or environ.get(TOKEN_ENV_VAR)
    if not token:
        parser.error(f"give the connector token with --token or {TOKEN_ENV_VAR}")
    settings = Settings(
        server_url,
        token,
        args.workdir,
        args.claude_path,
        args.agents_dir,
        args.budget_usd,
        args.permission_timeout,
        args.orchestrator_mode,
        args.state_dir,
    )
    try:
        asyncio.run(run(settings, StreamConsole(stdout)))
    except TokenRejectedError:
        stderr.write(
            "error: the server did not accept the connector token; make a new one in the app\n"
        )
        return FAILURE_EXIT_CODE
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
    parser.add_argument("--token", help=f"connector token from your account ({TOKEN_ENV_VAR})")
    parser.add_argument("--workdir", type=Path, default=Path.cwd(), help="folder Claude works in")
    parser.add_argument("--claude-path", default=DEFAULT_CLAUDE_PATH, help="the claude executable")
    parser.add_argument(
        "--agents-dir", type=Path, default=DEFAULT_AGENTS_DIR, help="folder the agents are saved in"
    )
    parser.add_argument(
        "--budget-usd",
        type=_positive_number,
        default=DEFAULT_BUDGET_USD,
        help="spending cap for each agent session, in US dollars",
    )
    parser.add_argument(
        "--permission-timeout",
        type=_positive_number,
        default=DEFAULT_PERMISSION_TIMEOUT_SECONDS,
        help="seconds the user has to answer a permission request",
    )
    parser.add_argument(
        "--orchestrator-mode",
        type=OrchestratorMode,
        choices=list(OrchestratorMode),
        default=DEFAULT_ORCHESTRATOR_MODE,
        help="delegate: chelo hands work to your agents; chat: chelo only talks (safest)",
    )
    parser.add_argument(
        "--state-dir",
        type=Path,
        default=DEFAULT_STATE_DIR,
        help="where conversations are remembered",
    )
    return parser


def _positive_number(text: str) -> float:
    number = float(text)
    if number <= 0:
        raise argparse.ArgumentTypeError("the value must be more than zero")
    return number
