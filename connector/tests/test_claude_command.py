from office_connector.chelo_prompt import CHELO_PROMPT
from office_connector.claude_command import build_claude_command


def test_it_runs_the_given_executable_in_streaming_mode() -> None:
    command = build_claude_command("/bin/claude", agent=None, budget_usd=1.0)

    assert command[0] == "/bin/claude"
    assert "-p" in command
    assert command[command.index("--input-format") + 1] == "stream-json"
    assert command[command.index("--output-format") + 1] == "stream-json"
    assert "--verbose" in command


def test_chelo_can_only_talk_because_every_tool_is_off() -> None:
    command = build_claude_command("claude", agent=None, budget_usd=1.0)

    assert command[command.index("--tools") + 1] == ""
    assert "--agent" not in command


def test_chelo_is_told_who_it_is() -> None:
    command = build_claude_command("claude", agent=None, budget_usd=1.0)

    assert command[command.index("--append-system-prompt") + 1] == CHELO_PROMPT
    assert "chelo" in CHELO_PROMPT.lower()


def test_an_agent_the_user_made_runs_as_that_agent_with_the_tools_its_file_gives_it() -> None:
    command = build_claude_command("claude", agent="mailer", budget_usd=1.0)

    assert command[command.index("--agent") + 1] == "mailer"
    assert "--tools" not in command
    assert "--append-system-prompt" not in command


def test_every_session_has_a_spending_cap() -> None:
    chelo = build_claude_command("claude", agent=None, budget_usd=1.5)
    mailer = build_claude_command("claude", agent="mailer", budget_usd=0.25)

    assert chelo[chelo.index("--max-budget-usd") + 1] == "1.5"
    assert mailer[mailer.index("--max-budget-usd") + 1] == "0.25"
