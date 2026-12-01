from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_usage_reported import AgentUsageReported

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.claude_event import ClaudeEvent
from office_connector.claude_events.context_measured import ContextMeasured
from office_connector.claude_events.subagent_finished import SubagentFinished
from office_connector.claude_events.subagent_started import SubagentStarted
from office_connector.claude_events.thinking import Thinking
from office_connector.claude_events.tool_use import ToolUse
from office_connector.outgoing_message import OutgoingMessage

ERROR_WITHOUT_DETAILS_REPLY = "Claude Code reported an error without giving any details."
SESSION_ENDED_REPLY = "This session ended. Send another message to start a new one."


def _failure_text(detail: str | None) -> str:
    if detail is None:
        return ERROR_WITHOUT_DETAILS_REPLY
    return f"Claude Code reported an error: {detail}"


class EventTranslator:
    """Follows one Claude session and says what each agent in it is doing."""

    def __init__(self, agent_id: str, *, fresh_each_task: bool = False) -> None:
        self._agent_id = agent_id
        self._fresh_each_task = fresh_each_task
        self._context_tokens = 0
        self._context_window = 0
        self._statuses: dict[str, AgentStatus] = {}
        # Work handed to other agents that has not come back yet, by the call that handed it over.
        self._delegations: dict[str, str] = {}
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
        if isinstance(event, SubagentStarted):
            self._delegations[event.tool_use_id] = event.agent_name
            working = AgentStatus.WORKING
            return [*self._become(working), *self._become(working, event.agent_name)]
        if isinstance(event, SubagentFinished):
            agent = self._delegations.pop(event.tool_use_id, None)
            return [] if agent is None else self._become(AgentStatus.IDLE, agent)
        if isinstance(event, ContextMeasured):
            self._context_tokens = event.tokens
            return []
        # An error that said nothing would leave the user staring at a silent chat.
        silent_error = event.is_error and not self._replied_this_turn
        notice = [self._reply(_failure_text(event.error_detail))] if silent_error else []
        self._turns += 1
        self._context_window = event.context_window or self._context_window
        usage = self._usage(event.total_cost_usd)
        return [*notice, *self._become(AgentStatus.IDLE), *usage]

    def active_delegate(self) -> str | None:
        """The one agent doing work for this session, or none when it is not clear who."""
        agents = set(self._delegations.values())
        return next(iter(agents)) if len(agents) == 1 else None

    def snapshot(self) -> list[AgentStatusChanged]:
        """What every agent in this session is doing, for a server that missed the changes."""
        return [
            AgentStatusChanged(agent_id=agent, status=status)
            for agent, status in self._statuses.items()
        ]

    def wait_for_user(self) -> list[OutgoingMessage]:
        return self._shift(AgentStatus.WAITING_FOR_INPUT)

    def resume(self) -> list[OutgoingMessage]:
        return self._shift(AgentStatus.WORKING)

    def end_session(self, *, announce: bool = True) -> list[OutgoingMessage]:
        abandoned = sorted(set(self._delegations.values()))
        self._delegations.clear()
        idle = [message for agent in abandoned for message in self._become(AgentStatus.IDLE, agent)]
        notice = [self._reply(SESSION_ENDED_REPLY)] if announce else []
        return [*self._become(AgentStatus.IDLE), *idle, *notice]

    def _shift(self, status: AgentStatus) -> list[OutgoingMessage]:
        delegate = self.active_delegate()
        delegated = self._become(status, delegate) if delegate is not None else []
        return [*self._become(status), *delegated]

    def _usage(self, total_cost_usd: float | None) -> list[OutgoingMessage]:
        if total_cost_usd is None:
            return []
        # An agent that starts fresh each task has nothing in its context once the task is done.
        context = 0 if self._fresh_each_task else self._context_tokens
        usage = AgentUsageReported(
            agent_id=self._agent_id,
            total_cost_usd=total_cost_usd,
            turns=self._turns,
            context_tokens=context,
            context_window=self._context_window,
        )
        return [usage]

    def _reply(self, text: str) -> AgentReplied:
        return AgentReplied(agent_id=self._agent_id, text=text)

    def _become(self, status: AgentStatus, agent_id: str | None = None) -> list[OutgoingMessage]:
        target = agent_id or self._agent_id
        if self._statuses.get(target, AgentStatus.IDLE) is status:
            return []
        self._statuses[target] = status
        return [AgentStatusChanged(agent_id=target, status=status)]
