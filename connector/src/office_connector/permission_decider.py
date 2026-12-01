from collections.abc import Mapping
from typing import Protocol

from office_connector.permission_decision import PermissionDecision


class PermissionDecider(Protocol):
    async def decide(
        self, agent_id: str, tool_name: str, tool_input: Mapping[str, object]
    ) -> PermissionDecision: ...
