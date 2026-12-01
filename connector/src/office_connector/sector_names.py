from typing import Protocol


class SectorNames(Protocol):
    def names(self) -> tuple[str, ...]: ...

    def rename(self, slot: int, name: str) -> None: ...
