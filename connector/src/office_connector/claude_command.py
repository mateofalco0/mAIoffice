from office_connector.chelo_prompt import CHELO_PROMPT


def build_claude_command(claude_path: str, agent: str | None, budget_usd: float) -> list[str]:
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
    ]
    if agent is None:
        # An empty list turns every tool off: whoever holds the pairing code can only chat.
        return [*command, "--tools", "", "--append-system-prompt", CHELO_PROMPT]
    # The agent's own file decides its tools and its model.
    return [*command, "--agent", agent]
