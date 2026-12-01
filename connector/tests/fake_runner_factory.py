from fake_claude_runner import FakeClaudeRunner

from office_connector.claude_events.claude_event import ClaudeEvent


class FakeRunnerFactory:
    """Hands out a scripted runner per agent and remembers every one it started."""

    def __init__(
        self, scripts: dict[str, list[ClaudeEvent]] | None = None, *, keep_open: bool = True
    ) -> None:
        self._scripts = scripts or {}
        self._keep_open = keep_open
        self.started: list[str] = []
        self.runners: list[FakeClaudeRunner] = []
        self.discarded: list[str] = []

    async def discard(self, agent_id: str) -> None:
        self.discarded.append(agent_id)

    async def start(self, agent_id: str) -> FakeClaudeRunner:
        self.started.append(agent_id)
        runner = FakeClaudeRunner(self._scripts.get(agent_id, []), keep_open=self._keep_open)
        self.runners.append(runner)
        return runner
