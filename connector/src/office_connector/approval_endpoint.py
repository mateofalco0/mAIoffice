from typing import Protocol


class ApprovalEndpoint(Protocol):
    def mcp_config_for(self, agent_id: str) -> str: ...
