from dataclasses import dataclass
from pathlib import Path

from office_connector.orchestrator_mode import OrchestratorMode


@dataclass(frozen=True)
class AppSettings:
    port: int
    # Where Office keeps what it must remember: the database, the keys and the conversations.
    home: Path
    # The folder Claude works in.
    workdir: Path
    web_dir: Path
    # Where the agents the user creates are saved, which is where Claude Code reads them.
    agents_dir: Path
    claude_path: str
    orchestrator_mode: OrchestratorMode
    budget_usd: float
    open_browser: bool
