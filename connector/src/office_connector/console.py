from typing import Protocol


class Console(Protocol):
    def show(self, text: str) -> None: ...
