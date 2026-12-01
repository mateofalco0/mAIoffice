import asyncio
import uuid
from collections.abc import Mapping

from office_protocol.permission_outcome import PermissionOutcome
from office_protocol.permission_requested import PermissionRequested
from office_protocol.permission_resolved import PermissionResolved

from office_connector.permission_channel import PermissionChannel
from office_connector.permission_decision import PermissionDecision
from office_connector.tool_summary import summarize_tool_call

DENIED_MESSAGE = "The user denied this request."
TIMED_OUT_MESSAGE = "The user did not answer in time, so the request was denied."


class PermissionBroker:
    """Turns Claude's permission questions into prompts for the user and waits for the answer."""

    def __init__(self, channel: PermissionChannel, timeout_seconds: float) -> None:
        self._channel = channel
        self._timeout_seconds = timeout_seconds
        self._pending: dict[str, asyncio.Future[bool]] = {}

    async def decide(
        self, agent_id: str, tool_name: str, tool_input: Mapping[str, object]
    ) -> PermissionDecision:
        request_id = uuid.uuid4().hex
        # A request from the orchestrator's session shows as coming from the agent doing the work.
        asking = await self._channel.actor_for(agent_id)
        answer: asyncio.Future[bool] = asyncio.get_running_loop().create_future()
        self._pending[request_id] = answer
        request = PermissionRequested(
            request_id=request_id,
            agent_id=asking,
            tool_name=tool_name,
            summary=summarize_tool_call(tool_input),
        )
        await self._channel.publish(request)
        await self._channel.set_waiting(agent_id, True)
        try:
            allowed = await asyncio.wait_for(answer, self._timeout_seconds)
            outcome = PermissionOutcome.ALLOWED if allowed else PermissionOutcome.DENIED
        except TimeoutError:
            outcome = PermissionOutcome.TIMED_OUT
        finally:
            del self._pending[request_id]
        await self._channel.publish(PermissionResolved(request_id=request_id, outcome=outcome))
        await self._channel.set_waiting(agent_id, False)
        return _decision_for(outcome)

    def answer(self, request_id: str, allowed: bool) -> None:
        # A stale or invented id, or a second answer to the same question, changes nothing.
        pending = self._pending.get(request_id)
        if pending is not None and not pending.done():
            pending.set_result(allowed)


def _decision_for(outcome: PermissionOutcome) -> PermissionDecision:
    if outcome is PermissionOutcome.ALLOWED:
        return PermissionDecision(allowed=True)
    message = TIMED_OUT_MESSAGE if outcome is PermissionOutcome.TIMED_OUT else DENIED_MESSAGE
    return PermissionDecision(allowed=False, message=message)
