import pytest
from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary

from office_connector.agent_file import parse_agent_summary, render_agent_file


def _request(**changes: object) -> AgentCreateRequested:
    fields: dict[str, object] = {
        "name": "mailer",
        "description": "Writes email",
        "tools": ["Read", "Grep"],
        "model": "sonnet",
        "instructions": "Draft emails.",
    }
    return AgentCreateRequested.model_validate({**fields, **changes})


def test_renders_the_frontmatter_and_then_the_instructions() -> None:
    text = render_agent_file(_request())

    assert text == (
        '---\nname: mailer\ndescription: "Writes email"\ntools: Read, Grep\nmodel: sonnet\n---\n'
        "\nDraft emails.\n"
    )


def test_an_agent_without_listed_tools_has_no_tools_line() -> None:
    assert "tools:" not in render_agent_file(_request(tools=[]))


@pytest.mark.parametrize(
    "description",
    ['Says "hi": loudly', "Línea con ñ y acentos", "Uses: colons and # hashes", "Two\nlines"],
)
def test_what_is_written_can_be_read_back_whatever_the_description_holds(
    description: str,
) -> None:
    text = render_agent_file(_request(description=description))

    summary = parse_agent_summary(text, "fallback")

    assert summary is not None
    assert (summary.name, summary.description) == ("mailer", description)


def test_reads_a_plain_description() -> None:
    text = "---\nname: coder\ndescription: Writes code. Use it often.\nmodel: sonnet\n---\nBody\n"

    assert parse_agent_summary(text, "x") == AgentSummary(
        name="coder",
        description="Writes code. Use it often.",
        model="sonnet",
        instructions="Body",
    )


def test_reads_single_quoted_text() -> None:
    text = "---\nname: coder\ndescription: 'It''s quick'\n---\n"

    assert parse_agent_summary(text, "x") == AgentSummary(name="coder", description="It's quick")


def test_reads_a_description_written_as_a_folded_block() -> None:
    text = "---\nname: coder\ndescription: >\n  Writes code\n  and tests it.\ntools: Read\n---\n"

    assert parse_agent_summary(text, "x") == AgentSummary(
        name="coder", description="Writes code and tests it.", tools=("Read",)
    )


def test_uses_the_file_name_when_the_frontmatter_has_no_name() -> None:
    text = "---\ndescription: Does things\n---\n"

    assert parse_agent_summary(text, "helper") == AgentSummary(
        name="helper", description="Does things"
    )


@pytest.mark.parametrize(
    "text",
    [
        "no frontmatter at all",
        "---\nname: coder\n---\nBody",
        "---\nname: coder\ndescription:\n---\n",
        '---\nname: coder\ndescription: ""\n---\n',
    ],
)
def test_a_file_that_is_not_a_usable_agent_is_skipped(text: str) -> None:
    assert parse_agent_summary(text, "x") is None


def test_lines_of_the_frontmatter_that_are_not_fields_are_ignored() -> None:
    text = "---\nname: coder\n# a comment\n  indented: value\ndescription: Does things\n---\n"

    assert parse_agent_summary(text, "x") == AgentSummary(name="coder", description="Does things")


def test_text_in_double_quotes_that_is_not_valid_escaping_is_kept_as_written() -> None:
    text = '---\nname: coder\ndescription: "Path C:\\temp \\q"\n---\n'

    summary = parse_agent_summary(text, "x")

    assert summary is not None
    assert summary.description.startswith("Path C:")


def test_a_turn_limit_is_written_to_the_frontmatter() -> None:
    text = render_agent_file(_request(max_turns=7))

    assert "model: sonnet\nmaxTurns: 7\n---" in text


def test_no_turn_limit_means_no_line_for_it() -> None:
    assert "maxTurns" not in render_agent_file(_request())


def test_reads_back_everything_the_file_was_written_with() -> None:
    text = render_agent_file(_request(max_turns=6))

    summary = parse_agent_summary(text, "fallback")

    assert summary == AgentSummary(
        name="mailer",
        description="Writes email",
        model="sonnet",
        tools=("Read", "Grep"),
        instructions="Draft emails.",
        max_turns=6,
    )


def test_instructions_over_several_lines_come_back_whole() -> None:
    text = render_agent_file(_request(instructions="First line.\n\nSecond paragraph."))

    summary = parse_agent_summary(text, "fallback")

    assert summary is not None
    assert summary.instructions == "First line.\n\nSecond paragraph."


def test_a_file_that_says_little_gives_empty_values_for_the_rest() -> None:
    text = "---\nname: hand\ndescription: Written by hand\n---\n"

    summary = parse_agent_summary(text, "hand")

    assert summary == AgentSummary(name="hand", description="Written by hand")


@pytest.mark.parametrize("limit", ["0", "many", "-2", "2.5"])
def test_a_turn_limit_that_is_not_a_positive_whole_number_is_ignored(limit: str) -> None:
    text = f"---\nname: hand\ndescription: Hand\nmaxTurns: {limit}\n---\n"

    summary = parse_agent_summary(text, "hand")

    assert summary is not None
    assert summary.max_turns is None


def test_tools_are_split_on_commas_and_trimmed() -> None:
    text = "---\nname: hand\ndescription: Hand\ntools: Read,  Grep , Glob\n---\n"

    summary = parse_agent_summary(text, "hand")

    assert summary is not None
    assert summary.tools == ("Read", "Grep", "Glob")


def test_an_agent_with_connected_apps_is_allowed_their_tools_as_well() -> None:
    text = render_agent_file(_request(connectors=["gmail", "google-sheets"]))

    tools = next(line for line in text.splitlines() if line.startswith("tools:"))
    assert "mcp__claude_ai_Google_Drive__*" in tools
    assert "mcp__claude_ai_Gmail__create_draft" in tools


def test_an_agent_with_every_tool_needs_nothing_added_for_its_apps() -> None:
    text = render_agent_file(_request(tools=[], connectors=["gmail"]))

    assert "tools:" not in text


def test_the_tools_added_for_the_apps_are_not_read_back_as_tools_the_user_chose() -> None:
    text = render_agent_file(_request(connectors=["gmail"]))

    summary = parse_agent_summary(text, "fallback")

    assert summary is not None
    assert summary.tools == ("Read", "Grep")


def test_a_gmail_agent_is_not_given_the_tools_that_send_or_delete() -> None:
    text = render_agent_file(_request(connectors=["gmail"]))

    tools = next(line for line in text.splitlines() if line.startswith("tools:"))
    assert "send_message" not in tools
    assert "trash_thread" not in tools
    assert "mcp__claude_ai_Gmail__*" not in tools
