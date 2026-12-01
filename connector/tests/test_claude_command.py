from office_connector.chelo_prompt import CHELO_PROMPT
from office_connector.claude_command import build_claude_command


def test_it_runs_the_given_executable_in_streaming_mode() -> None:
    command = build_claude_command("/bin/claude")

    assert command[0] == "/bin/claude"
    assert "-p" in command
    assert command[command.index("--input-format") + 1] == "stream-json"
    assert command[command.index("--output-format") + 1] == "stream-json"
    assert "--verbose" in command


def test_chelo_can_only_talk_because_every_tool_is_off() -> None:
    command = build_claude_command("claude")

    assert command[command.index("--tools") + 1] == ""


def test_chelo_is_told_who_it_is() -> None:
    command = build_claude_command("claude")

    assert command[command.index("--append-system-prompt") + 1] == CHELO_PROMPT
    assert "chelo" in CHELO_PROMPT.lower()
