from dataclasses import dataclass
from pathlib import Path

from office_connector.orchestrator_mode import OrchestratorMode


@dataclass(frozen=True)
class Settings:
    server_url: str
    connector_token: str
    workdir: Path
    claude_path: str
    agents_dir: Path
    budget_usd: float
    permission_timeout_seconds: float
    orchestrator_mode: OrchestratorMode
    state_dir: Path
