from office_connector.chelo_prompt import CHELO_PROMPT


def build_claude_command(claude_path: str) -> list[str]:
    return [
        claude_path,
        "-p",
        "--input-format",
        "stream-json",
        "--output-format",
        "stream-json",
        "--verbose",
        # An empty list turns every tool off: whoever holds the pairing code can only chat.
        "--tools",
        "",
        "--append-system-prompt",
        CHELO_PROMPT,
    ]
