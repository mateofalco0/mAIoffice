import json
import runpy
import sys
from pathlib import Path

import pytest

from office_protocol.export_schema import main, render_schema, write_schema

MESSAGE_TYPES = {
    "agent_status_changed",
    "chat_message_sent",
    "agent_create_requested",
    "session_opened",
    "agent_replied",
    "agents_list_requested",
    "agents_listed",
    "agent_created",
    "agent_creation_failed",
    "agent_dismiss_requested",
    "agent_move_requested",
    "agent_dismissed",
    "agent_dismissal_failed",
    "agent_update_requested",
    "agent_updated",
    "agent_update_failed",
    "conversation_reset_requested",
    "conversation_reset",
    "sector_rename_requested",
    "sectors_listed",
    "permission_requested",
    "permission_answered",
    "agent_usage_reported",
    "permission_resolved",
    "connector_status_changed",
}


def test_schema_describes_every_message_type() -> None:
    schema_text = render_schema()

    for message_type in MESSAGE_TYPES:
        assert f'"{message_type}"' in schema_text


def test_schema_is_valid_json() -> None:
    assert isinstance(json.loads(render_schema()), dict)


def test_schema_is_deterministic() -> None:
    assert render_schema() == render_schema()


def test_writes_the_schema_to_the_given_file(tmp_path: Path) -> None:
    destination = tmp_path / "messages.schema.json"

    write_schema(destination)

    assert destination.read_text(encoding="utf-8") == render_schema()


def test_the_command_writes_the_schema_where_it_is_told(tmp_path: Path) -> None:
    destination = tmp_path / "messages.schema.json"

    assert main([str(destination)]) == 0

    assert destination.read_text(encoding="utf-8") == render_schema()


def test_the_command_needs_a_destination() -> None:
    with pytest.raises(SystemExit) as refused:
        main([])

    assert refused.value.code == 2


def test_running_the_package_as_a_program_writes_the_schema(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    destination = tmp_path / "messages.schema.json"
    monkeypatch.setattr(sys, "argv", ["office_protocol", str(destination)])

    with pytest.raises(SystemExit) as finished:
        runpy.run_module("office_protocol", run_name="__main__")

    assert finished.value.code == 0
    assert destination.exists()


def test_every_message_requires_its_type_field() -> None:
    definitions = json.loads(render_schema())["$defs"]
    messages = [
        definition
        for definition in definitions.values()
        if "type" in definition.get("properties", {})
    ]

    assert len(messages) == len(MESSAGE_TYPES)
    for message in messages:
        assert "type" in message["required"]
