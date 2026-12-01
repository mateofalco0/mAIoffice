#!/usr/bin/env python3
"""Stands in for the claude binary: answers every stream-json user message with an echo."""

import json
import os
import sys
import time


def emit(event: dict[str, object]) -> None:
    sys.stdout.write(json.dumps(event) + "\n")
    sys.stdout.flush()


def main() -> None:
    emit({"type": "system", "subtype": "init"})
    for line in sys.stdin:
        text = json.loads(line)["message"]["content"]
        block = {"type": "text", "text": f"echo: {text}"}
        emit({"type": "assistant", "message": {"content": [block]}})
        emit({"type": "result", "subtype": "success", "is_error": False, "result": f"echo: {text}"})
    if os.environ.get("FAKE_CLAUDE_MODE") == "stubborn":
        time.sleep(60)


main()
