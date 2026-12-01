from dataclasses import dataclass


@dataclass(frozen=True)
class SessionStart:
    session_id: str
    # True picks up a conversation Claude Code already has; False starts one under this id.
    resume: bool
