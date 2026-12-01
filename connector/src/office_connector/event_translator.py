from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_usage_reported import AgentUsageReported

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.claude_event import ClaudeEvent
from office_connector.claude_events.thinking import Thinking
from office_connector.claude_events.tool_use import ToolUse
from office_connector.outgoing_message import OutgoingMessage

ERROR_WITHOUT_DETAILS_REPLY = "Claude Code reported an error without giving any details."
SESSION_ENDED_REPLY = "This session ended. Send another message to start a new one."


class EventTranslator:
    def __init__(self, agent_id: str) -> None:
        self._agent_id = agent_id
        self._status = AgentStatus.IDLE
        self._replied_this_turn = False
        self._turns = 0

    def begin_turn(self) -> list[OutgoingMessage]:
        self._replied_this_turn = False
        return self._become(AgentStatus.WORKING)

    def translate(self, event: ClaudeEvent) -> list[OutgoingMessage]:
        if isinstance(event, Thinking | ToolUse):
            return self._become(AgentStatus.WORKING)
        if isinstance(event, AssistantText):
            self._replied_this_turn = True
            return [*self._become(AgentStatus.WORKING), self._reply(event.text)]
        # An error that said nothing would leave the user staring at a silent chat.
        silent_error = event.is_error and not self._replied_this_turn
        notice = [self._reply(ERROR_WITHOUT_DETAILS_REPLY)] if silent_error else []
        self._turns += 1
        usage = self._usage(event.total_cost_usd)
        return [*notice, *self._become(AgentStatus.IDLE), *usage]

    def end_session(self) -> list[OutgoingMessage]:
        return [*self._become(AgentStatus.IDLE), self._reply(SESSION_ENDED_REPLY)]

    def _usage(self, total_cost_usd: float | None) -> list[OutgoingMessage]:
        if total_cost_usd is None:
            return []
        usage = AgentUsageReported(
            agent_id=self._agent_id, total_cost_usd=total_cost_usd, turns=self._turns
        )
        return [usage]

    def _reply(self, text: str) -> AgentReplied:
        return AgentReplied(agent_id=self._agent_id, text=text)

    def _become(self, status: AgentStatus) -> list[OutgoingMessage]:
        if self._status is status:
            return []
        self._status = status
        return [AgentStatusChanged(agent_id=self._agent_id, status=status)]
