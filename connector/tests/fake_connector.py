class FakeConnector:
    """Stands in for one connection's worth of work: ends, or breaks the way a link does."""

    def __init__(self, outcome: BaseException | None) -> None:
        self._outcome = outcome

    async def run(self) -> None:
        if self._outcome is not None:
            raise self._outcome
