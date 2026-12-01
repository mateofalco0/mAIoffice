import json
from pathlib import Path

from office_protocol.message import MESSAGE_ADAPTER

JSON_INDENT = 2


def render_schema() -> str:
    return json.dumps(MESSAGE_ADAPTER.json_schema(), indent=JSON_INDENT, sort_keys=True) + "\n"


def write_schema(destination: Path) -> None:
    destination.write_text(render_schema(), encoding="utf-8")
