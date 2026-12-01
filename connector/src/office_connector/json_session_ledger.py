import json
from pathlib import Path


class JsonSessionLedger:
    """Remembers each agent's Claude session, per work folder, so a restart keeps the chat."""

    def __init__(self, path: Path, workdir: Path) -> None:
        self._path = path
        # Claude Code keeps conversations per folder, so a session only makes sense in its own.
        self._folder = str(workdir.resolve())

    def lookup(self, agent_id: str) -> str | None:
        return self._load().get(self._folder, {}).get(agent_id)

    def remember(self, agent_id: str, session_id: str) -> None:
        ledger = self._load()
        ledger.setdefault(self._folder, {})[agent_id] = session_id
        self._save(ledger)

    def forget(self, agent_id: str) -> None:
        ledger = self._load()
        if ledger.get(self._folder, {}).pop(agent_id, None) is not None:
            self._save(ledger)

    def _load(self) -> dict[str, dict[str, str]]:
        # Remembering is a convenience, so a missing or damaged file just means starting fresh.
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
        except (FileNotFoundError, json.JSONDecodeError):
            return {}
        if not isinstance(raw, dict):
            return {}
        return {
            str(folder): {
                str(agent): sid for agent, sid in sessions.items() if isinstance(sid, str)
            }
            for folder, sessions in raw.items()
            if isinstance(sessions, dict)
        }

    def _save(self, ledger: dict[str, dict[str, str]]) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        # Written beside the file and moved over it, so a crash never leaves half a file.
        temporary = self._path.with_suffix(".tmp")
        temporary.write_text(json.dumps(ledger, indent=2), encoding="utf-8")
        temporary.replace(self._path)
