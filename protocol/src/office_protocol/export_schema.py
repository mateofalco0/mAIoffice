import argparse
import json
from collections.abc import Sequence
from pathlib import Path

from office_protocol.message import MESSAGE_ADAPTER

JSON_INDENT = 2


def render_schema() -> str:
    # Serialization mode lists the fields every sent message carries, such as its type.
    return (
        json.dumps(
            MESSAGE_ADAPTER.json_schema(mode="serialization"), indent=JSON_INDENT, sort_keys=True
        )
        + "\n"
    )


def write_schema(destination: Path) -> None:
    destination.write_text(render_schema(), encoding="utf-8")


def main(argv: Sequence[str]) -> int:
    parser = argparse.ArgumentParser(prog="office_protocol", description="Write the JSON Schema.")
    parser.add_argument("destination", type=Path, help="file the schema is written to")
    write_schema(parser.parse_args(argv).destination)
    return 0
