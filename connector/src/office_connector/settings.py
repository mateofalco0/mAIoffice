from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    server_url: str
    workdir: Path
    claude_path: str
    agents_dir: Path
    budget_usd: float
