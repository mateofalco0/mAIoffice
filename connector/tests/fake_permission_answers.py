class FakePermissionAnswers:
    def __init__(self) -> None:
        self.answered: list[tuple[str, bool]] = []

    def answer(self, request_id: str, allowed: bool) -> None:
        self.answered.append((request_id, allowed))
