# Claude Code names an MCP tool mcp__<server>__<tool>, and --permission-prompt-tool takes that name.
SERVER_NAME = "office"
TOOL_NAME = "approve"
PERMISSION_PROMPT_TOOL = f"mcp__{SERVER_NAME}__{TOOL_NAME}"
# Tells the approval server which agent is asking, since all of them share one server.
AGENT_HEADER = "X-Office-Agent"
