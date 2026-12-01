from office_connector.connector_apps import KNOWN_SERVERS, denied_connector_tools, tool_patterns_for


def _servers(denied: list[str]) -> set[str]:
    return {pattern.removeprefix("mcp__claude_ai_").removesuffix("__*") for pattern in denied}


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


def test_every_pattern_names_the_tools_of_one_connector() -> None:
    for pattern in denied_connector_tools(("gmail",)):
        assert pattern.startswith("mcp__claude_ai_")
        assert pattern.endswith("__*")


def test_an_agent_needs_the_tools_of_its_apps_named_in_its_own_list() -> None:
    assert tool_patterns_for(("gmail",)) == ["mcp__claude_ai_Gmail__*"]


def test_docs_and_sheets_need_the_drive_tools_once() -> None:
    patterns = tool_patterns_for(("google-docs", "google-sheets", "gmail"))

    assert patterns == ["mcp__claude_ai_Google_Drive__*", "mcp__claude_ai_Gmail__*"]


def test_no_apps_need_no_tools() -> None:
    assert tool_patterns_for(()) == []
