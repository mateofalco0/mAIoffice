from office_connector.tool_summary import MAX_SUMMARY_CHARS, summarize_tool_call


def test_a_shell_command_is_shown_as_the_command() -> None:
    assert summarize_tool_call({"command": "rm -rf build"}) == "rm -rf build"


def test_a_file_tool_is_shown_as_the_path() -> None:
    assert summarize_tool_call({"file_path": "/work/note.txt", "content": "hi"}) == (
        "/work/note.txt"
    )


def test_anything_else_is_shown_as_its_input() -> None:
    assert summarize_tool_call({"url": "https://example.com"}) == ('{"url": "https://example.com"}')


def test_a_blank_command_falls_back_to_the_input() -> None:
    assert summarize_tool_call({"command": "  "}) == '{"command": "  "}'


def test_no_input_still_has_something_to_show() -> None:
    assert summarize_tool_call({}) == "{}"


def test_a_very_long_input_is_cut_so_the_prompt_stays_readable() -> None:
    summary = summarize_tool_call({"command": "x" * (MAX_SUMMARY_CHARS * 3)})

    assert len(summary) == MAX_SUMMARY_CHARS
    assert summary.endswith("…")


def test_an_input_that_json_cannot_hold_is_still_shown() -> None:
    assert "object" in summarize_tool_call({"value": object()})
