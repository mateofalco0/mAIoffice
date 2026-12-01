from collections.abc import Mapping

from office_connector.permission_decision import PermissionDecision


class FakePermissionDecider:
    def __init__(self, decision: PermissionDecision) -> None:
        self._decision = decision
        self.calls: list[tuple[str, str, dict[str, object]]] = []

    async def decide(
        self, agent_id: str, tool_name: str, tool_input: Mapping[str, object]
    ) -> PermissionDecision:
        self.calls.append((agent_id, tool_name, dict(tool_input)))
        return self._decision
