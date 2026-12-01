from typing import Protocol


class PermissionAnswers(Protocol):
    def answer(self, request_id: str, allowed: bool) -> None: ...
