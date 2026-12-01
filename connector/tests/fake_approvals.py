class FakeApprovals:
    def mcp_config_for(self, agent_id: str) -> str:
        return f"config-for-{agent_id}"
