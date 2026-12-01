from pathlib import Path

from office_connector.json_file import read_json_object, write_json_object

NAMES_KEY = "names"
DEFAULT_SECTOR_NAMES: tuple[str, ...] = ("Development", "Inbox", "Documents", "General")


class JsonSectorNames:
    """The name written on each of the four rooms, kept in a file beside the sessions."""

    def __init__(self, path: Path) -> None:
        self._path = path

    def names(self) -> tuple[str, ...]:
        stored = read_json_object(self._path).get(NAMES_KEY)
        if not isinstance(stored, list):
            return DEFAULT_SECTOR_NAMES
        return tuple(
            _usable(stored[slot] if slot < len(stored) else None, default)
            for slot, default in enumerate(DEFAULT_SECTOR_NAMES)
        )

    def rename(self, slot: int, name: str) -> None:
        names = list(self.names())
        names[slot] = name
        write_json_object(self._path, {NAMES_KEY: names})


def _usable(name: object, default: str) -> str:
    return name if isinstance(name, str) and name.strip() else default
