import uuid
from pathlib import Path

from office_protocol.orchestrator import ORCHESTRATOR_NAME

from office_connector.agent_settings import DEFAULT_AGENT_SETTINGS
from office_connector.agent_settings_store import AgentSettingsStore
from office_connector.approval_endpoint import ApprovalEndpoint
from office_connector.claude_command import build_claude_command
from office_connector.claude_process import ClaudeProcess
from office_connector.orchestrator_mode import OrchestratorMode
from office_connector.session_ledger import SessionLedger
from office_connector.session_start import SessionStart


class ClaudeProcessFactory:
    def __init__(
        self,
        claude_path: str,
        workdir: Path,
        budget_usd: float,
        approvals: ApprovalEndpoint,
        mode: OrchestratorMode,
        ledger: SessionLedger,
        settings: AgentSettingsStore,
    ) -> None:
        self._claude_path = claude_path
        self._workdir = workdir
        self._budget_usd = budget_usd
        self._approvals = approvals
        self._mode = mode
        self._ledger = ledger
        self._settings = settings

    def prepare(self, agent_id: str) -> list[str]:
        """The command for the agent's next session, picking up its conversation when it has one."""
        known = self._ledger.lookup(agent_id)
        session = SessionStart(known, resume=True) if known else self._new_session(agent_id)
        agent = None if agent_id == ORCHESTRATOR_NAME else agent_id
        return build_claude_command(
            self._claude_path,
            agent,
            self._budget_usd,
            self._approvals.mcp_config_for(agent_id),
            self._mode,
            session,
            self._needs_connectors(agent_id),
        )

    async def start(self, agent_id: str) -> ClaudeProcess:
        return await ClaudeProcess.start(self.prepare(agent_id), self._workdir)

    async def discard(self, agent_id: str) -> None:
        self._ledger.forget(agent_id)

    def _needs_connectors(self, agent_id: str) -> bool:
        if agent_id == ORCHESTRATOR_NAME:
            # Chelo hands work on, and the agents it hands it to can only use what it has.
            return any(settings.connectors for settings in self._settings.everyone().values())
        return (self._settings.lookup(agent_id) or DEFAULT_AGENT_SETTINGS).connectors

    def _new_session(self, agent_id: str) -> SessionStart:
        session = SessionStart(str(uuid.uuid4()), resume=False)
        self._ledger.remember(agent_id, session.session_id)
        return session
