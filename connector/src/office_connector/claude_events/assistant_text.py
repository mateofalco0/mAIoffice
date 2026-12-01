from dataclasses import dataclass


@dataclass(frozen=True)
class AssistantText:
    text: str
