import json
from pathlib import Path


def read_json_object(path: Path) -> dict[str, object]:
    """What a settings file holds, or nothing when it is missing or damaged."""
    # These files are a convenience, so a missing or damaged one just means starting fresh.
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {}
    return {str(key): value for key, value in raw.items()} if isinstance(raw, dict) else {}


def write_json_object(path: Path, content: dict[str, object]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Written beside the file and moved over it, so a crash never leaves half a file.
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(content, indent=2), encoding="utf-8")
    temporary.replace(path)
