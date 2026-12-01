from office_connector.approval_tool import PERMISSION_PROMPT_TOOL
from office_connector.chelo_prompt import chelo_prompt
from office_connector.orchestrator_mode import OrchestratorMode
from office_connector.session_start import SessionStart


def build_claude_command(
    claude_path: str,
    agent: str | None,
    budget_usd: float,
    mcp_config: str,
    mode: OrchestratorMode,
    session: SessionStart,
) -> list[str]:
    command = [
        claude_path,
        "-p",
        "--input-format",
        "stream-json",
        "--output-format",
        "stream-json",
        "--verbose",
        # Claude Code stops the session once its estimated spend reaches this, whatever it is doing.
        "--max-budget-usd",
        str(budget_usd),
        # Anything that needs permission is asked of the user in the web app, never decided here.
        "--mcp-config",
        mcp_config,
        "--permission-prompt-tool",
        PERMISSION_PROMPT_TOOL,
        "--resume" if session.resume else "--session-id",
        session.session_id,
    ]
    if agent is None:
        prompt = ["--append-system-prompt", chelo_prompt(mode)]
        if mode is OrchestratorMode.DELEGATE:
            # The default tools, because the agents chelo hands work to can only use what it has.
            return [*command, *prompt]
        # An empty list turns every tool off, so anyone with the connector token can only chat.
        return [*command, "--tools", "", *prompt]
    # The agent's own file decides its tools and its model.
    return [*command, "--agent", agent]
