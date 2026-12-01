from pathlib import Path

from office_protocol.orchestrator import ORCHESTRATOR_NAME

from office_connector.claude_command import build_claude_command
from office_connector.claude_process import ClaudeProcess


class ClaudeProcessFactory:
    def __init__(self, claude_path: str, workdir: Path, budget_usd: float) -> None:
        self._claude_path = claude_path
        self._workdir = workdir
        self._budget_usd = budget_usd

    def command_for(self, agent_id: str) -> list[str]:
        agent = None if agent_id == ORCHESTRATOR_NAME else agent_id
        return build_claude_command(self._claude_path, agent, self._budget_usd)

    async def start(self, agent_id: str) -> ClaudeProcess:
        return await ClaudeProcess.start(self.command_for(agent_id), self._workdir)
