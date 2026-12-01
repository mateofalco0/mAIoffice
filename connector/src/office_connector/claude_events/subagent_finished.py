from dataclasses import dataclass


@dataclass(frozen=True)
class SubagentFinished:
    tool_use_id: str
