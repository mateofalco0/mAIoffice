class FakeSectorNames:
    def __init__(self) -> None:
        self._names = ["Development", "Inbox", "Documents", "General"]

    def names(self) -> tuple[str, ...]:
        return tuple(self._names)

    def rename(self, slot: int, name: str) -> None:
        self._names[slot] = name
