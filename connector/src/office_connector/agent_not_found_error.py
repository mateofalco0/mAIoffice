class AgentNotFoundError(Exception):
    def __init__(self, name: str) -> None:
        super().__init__(f"There is no agent named {name!r}.")
        self.name = name
