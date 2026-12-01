from typing import Protocol

from office_connector.claude_runner import ClaudeRunner


class RunnerFactory(Protocol):
    async def start(self, agent_id: str) -> ClaudeRunner: ...

    async def discard(self, agent_id: str) -> None: ...
