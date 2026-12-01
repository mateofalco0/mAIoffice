import json
from pathlib import Path

from office_protocol.export_schema import render_schema, write_schema

MESSAGE_TYPES = {
    "agent_status_changed",
    "chat_message_sent",
    "agent_create_requested",
    "session_opened",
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
