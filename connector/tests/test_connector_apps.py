from office_connector.connector_apps import (
    GMAIL_ALL_TOOLS,
    GMAIL_SAFE_TOOLS,
    KNOWN_SERVERS,
    allowed_connector_tools,
    denied_connector_tools,
    tool_patterns_for,
)

GMAIL = "mcp__claude_ai_Gmail__"
NEVER_FOR_AN_AGENT = (
    "send_message",
    "reply",
    "forward",
    "delete_draft",
    "trash_message",
    "trash_thread",
    "untrash_message",
    "delete_label",
    "mark_message_spam",
)


def _servers(denied: list[str]) -> set[str]:
    # Only the patterns that name a whole connector, not the single tools denied inside one.
    return {
        pattern.removeprefix("mcp__claude_ai_").removesuffix("__*")
        for pattern in denied
        if pattern.endswith("__*")
    }


def test_an_agent_with_gmail_may_use_nothing_else() -> None:
    denied = _servers(denied_connector_tools(("gmail",)))

    assert denied == set(KNOWN_SERVERS) - {"Gmail"}


def test_docs_and_sheets_are_made_through_drive_so_choosing_them_keeps_drive() -> None:
    for app in ("google-docs", "google-sheets", "google-drive"):
        denied = _servers(denied_connector_tools((app,)))

        assert "Google_Drive" not in denied
        assert "Gmail" in denied


def test_several_apps_keep_all_of_their_servers() -> None:
    denied = _servers(denied_connector_tools(("gmail", "google-sheets")))

    assert denied == set(KNOWN_SERVERS) - {"Gmail", "Google_Drive"}


def test_the_same_server_chosen_twice_is_kept_once() -> None:
    patterns = denied_connector_tools(("google-docs", "google-sheets"))

    assert len(patterns) == len(set(patterns)) == len(KNOWN_SERVERS) - 1


def test_every_pattern_names_a_whole_connector_or_one_of_the_gmail_tools() -> None:
    for pattern in denied_connector_tools(("gmail",)):
        assert pattern.startswith("mcp__claude_ai_")
        assert pattern.endswith("__*") or pattern.removeprefix(GMAIL) in GMAIL_ALL_TOOLS


def test_gmail_gives_an_agent_only_the_tools_to_read_and_to_draft() -> None:
    assert tool_patterns_for(("gmail",)) == [f"{GMAIL}{tool}" for tool in GMAIL_SAFE_TOOLS]


def test_the_gmail_tools_an_agent_is_given_can_read_and_draft_but_never_send_or_delete() -> None:
    given = tool_patterns_for(("gmail",))

    for tool in ("search_threads", "get_message", "get_thread", "create_draft", "update_draft"):
        assert f"{GMAIL}{tool}" in given
    for tool in NEVER_FOR_AN_AGENT:
        assert f"{GMAIL}{tool}" not in given


def test_every_gmail_tool_is_either_given_or_known_to_be_withheld() -> None:
    assert set(GMAIL_SAFE_TOOLS) <= set(GMAIL_ALL_TOOLS)
    assert len(GMAIL_ALL_TOOLS) == 31
    assert set(NEVER_FOR_AN_AGENT) <= set(GMAIL_ALL_TOOLS) - set(GMAIL_SAFE_TOOLS)


def test_docs_and_sheets_need_the_drive_tools_once() -> None:
    patterns = tool_patterns_for(("google-docs", "google-sheets", "gmail"))

    assert patterns[0] == "mcp__claude_ai_Google_Drive__*"
    assert patterns[1:] == [f"{GMAIL}{tool}" for tool in GMAIL_SAFE_TOOLS]
    assert tool_patterns_for(("google-docs", "google-sheets")) == ["mcp__claude_ai_Google_Drive__*"]


def test_no_apps_need_no_tools() -> None:
    assert tool_patterns_for(()) == []


def test_with_gmail_the_tools_that_send_and_delete_are_denied_one_by_one() -> None:
    denied = denied_connector_tools(("gmail",))

    for tool in NEVER_FOR_AN_AGENT:
        assert f"{GMAIL}{tool}" in denied
    for tool in GMAIL_SAFE_TOOLS:
        assert f"{GMAIL}{tool}" not in denied
    assert f"{GMAIL}*" not in denied


def test_without_gmail_the_whole_connector_is_denied_instead() -> None:
    denied = denied_connector_tools(("google-docs",))

    assert f"{GMAIL}*" in denied
    assert f"{GMAIL}send_message" not in denied


def test_with_gmail_looking_at_the_mail_needs_no_permission() -> None:
    allowed = allowed_connector_tools(("gmail", "google-drive"))

    assert sorted(allowed) == [
        f"{GMAIL}{tool}"
        for tool in (
            "get_draft",
            "get_message",
            "get_thread",
            "list_drafts",
            "list_labels",
            "search_threads",
        )
    ]


def test_writing_a_draft_still_needs_permission() -> None:
    allowed = allowed_connector_tools(("gmail",))

    assert f"{GMAIL}create_draft" not in allowed
    assert f"{GMAIL}update_draft" not in allowed
    assert set(allowed) <= set(tool_patterns_for(("gmail",)))


def test_nothing_is_allowed_beforehand_without_gmail() -> None:
    assert allowed_connector_tools(("google-drive", "google-docs")) == []
    assert allowed_connector_tools(()) == []
