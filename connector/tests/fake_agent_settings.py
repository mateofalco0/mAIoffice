from office_connector.agent_settings import AgentSettings


class FakeAgentSettings:
    def __init__(self, known: dict[str, AgentSettings] | None = None) -> None:
        self.known = dict(known or {})

    def lookup(self, name: str) -> AgentSettings | None:
        return self.known.get(name)

    def remember(self, name: str, settings: AgentSettings) -> None:
        self.known[name] = settings

    def forget(self, name: str) -> None:
        self.known.pop(name, None)

    def everyone(self) -> dict[str, AgentSettings]:
        return dict(self.known)
