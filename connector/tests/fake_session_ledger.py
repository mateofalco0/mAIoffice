class FakeSessionLedger:
    def __init__(self, known: dict[str, str] | None = None) -> None:
        self.known = dict(known or {})

    def lookup(self, agent_id: str) -> str | None:
        return self.known.get(agent_id)

    def remember(self, agent_id: str, session_id: str) -> None:
        self.known[agent_id] = session_id

    def forget(self, agent_id: str) -> None:
        self.known.pop(agent_id, None)
