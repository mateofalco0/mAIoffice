import pytest

from office_connector.chelo_prompt import chelo_prompt
from office_connector.claude_command import build_claude_command
from office_connector.orchestrator_mode import OrchestratorMode
from office_connector.session_start import SessionStart

NEW = SessionStart("11111111-1111-1111-1111-111111111111", resume=False)


def _command(
    agent: str | None = None,
    *,
    path: str = "claude",
    budget: float = 1.0,
    config: str = "{}",
    mode: OrchestratorMode = OrchestratorMode.CHAT,
    session: SessionStart = NEW,
    connectors: tuple[str, ...] = (),
) -> list[str]:
    return build_claude_command(path, agent, budget, config, mode, session, connectors)


def test_it_runs_the_given_executable_in_streaming_mode() -> None:
    command = _command(path="/bin/claude")

    assert command[0] == "/bin/claude"
    assert "-p" in command
    assert command[command.index("--input-format") + 1] == "stream-json"
    assert command[command.index("--output-format") + 1] == "stream-json"
    assert "--verbose" in command


def test_chelo_can_only_talk_because_every_tool_is_off() -> None:
    command = _command()

    assert command[command.index("--tools") + 1] == ""
    assert "--agent" not in command


def test_chelo_is_told_who_it_is() -> None:
    command = _command()

    assert command[command.index("--append-system-prompt") + 1] == chelo_prompt(
        OrchestratorMode.CHAT
    )
    assert "chelo" in chelo_prompt(OrchestratorMode.CHAT).lower()


def test_an_agent_the_user_made_runs_as_that_agent_with_the_tools_its_file_gives_it() -> None:
    command = _command("mailer")

    assert command[command.index("--agent") + 1] == "mailer"
    assert "--tools" not in command
    assert "--append-system-prompt" not in command


def test_every_session_has_a_spending_cap() -> None:
    chelo = _command(budget=1.5)
    mailer = _command("mailer", budget=0.25)

    assert chelo[chelo.index("--max-budget-usd") + 1] == "1.5"
    assert mailer[mailer.index("--max-budget-usd") + 1] == "0.25"


def test_every_session_asks_the_user_through_the_office_approval_tool() -> None:
    command = _command("mailer", config="CFG")

    assert command[command.index("--mcp-config") + 1] == "CFG"
    assert command[command.index("--permission-prompt-tool") + 1] == "mcp__office__approve"


def test_in_delegate_mode_chelo_keeps_the_default_tools_so_its_agents_can_use_theirs() -> None:
    command = _command(mode=OrchestratorMode.DELEGATE)

    assert "--tools" not in command
    assert command[command.index("--append-system-prompt") + 1] == chelo_prompt(
        OrchestratorMode.DELEGATE
    )


def test_the_two_modes_tell_chelo_different_things() -> None:
    assert "Agent tool" in chelo_prompt(OrchestratorMode.DELEGATE)
    assert "no tools" in chelo_prompt(OrchestratorMode.CHAT)


def test_a_created_agent_ignores_the_orchestrator_mode() -> None:
    chat = _command("mailer", mode=OrchestratorMode.CHAT)
    delegate = _command("mailer", mode=OrchestratorMode.DELEGATE)

    assert chat == delegate


def test_a_new_session_is_started_under_the_id_that_will_be_remembered() -> None:
    command = _command("mailer")

    assert command[command.index("--session-id") + 1] == NEW.session_id
    assert "--resume" not in command


def test_a_remembered_session_is_picked_up_where_it_was_left() -> None:
    command = _command("mailer", session=SessionStart(NEW.session_id, resume=True))

    assert command[command.index("--resume") + 1] == NEW.session_id
    assert "--session-id" not in command


def test_no_session_loads_the_skills_and_commands_that_agents_never_use() -> None:
    for agent in (None, "mailer"):
        assert "--disable-slash-commands" in _command(agent)


def test_a_session_with_no_connected_apps_loads_none_of_them() -> None:
    command = _command("mailer", connectors=())

    assert "--strict-mcp-config" in command
    assert "--disallowedTools" not in command


def test_a_session_with_connected_apps_loads_them_but_leaves_out_the_others() -> None:
    command = _command("mailer", connectors=("gmail",))

    assert "--strict-mcp-config" not in command
    denied = command[command.index("--disallowedTools") + 1].split(",")
    assert "mcp__claude_ai_Google_Drive__*" in denied
    assert "mcp__claude_ai_Gmail__*" not in denied


def test_the_office_approval_tool_is_still_loaded_when_other_servers_are_left_out() -> None:
    command = _command("mailer", config="CFG", connectors=())

    assert "--strict-mcp-config" in command
    assert command[command.index("--mcp-config") + 1] == "CFG"


def test_a_gmail_session_names_the_tools_that_send_and_delete_as_denied() -> None:
    command = _command("mailer", connectors=("gmail",))

    denied = command[command.index("--disallowedTools") + 1].split(",")
    assert "mcp__claude_ai_Gmail__send_message" in denied
    assert "mcp__claude_ai_Gmail__trash_thread" in denied
    assert "mcp__claude_ai_Gmail__create_draft" not in denied


def test_a_gmail_session_reads_the_mail_without_asking_but_asks_before_drafting() -> None:
    command = _command("mailer", connectors=("gmail",))

    allowed = command[command.index("--allowedTools") + 1].split(",")
    assert "mcp__claude_ai_Gmail__get_message" in allowed
    assert "mcp__claude_ai_Gmail__search_threads" in allowed
    assert "mcp__claude_ai_Gmail__create_draft" not in allowed


@pytest.mark.parametrize("connectors", [(), ("google-drive",)])
def test_a_session_without_gmail_is_allowed_nothing_beforehand(connectors: tuple[str, ...]) -> None:
    assert "--allowedTools" not in _command("mailer", connectors=connectors)
