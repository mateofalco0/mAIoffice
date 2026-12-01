from dataclasses import dataclass


@dataclass(frozen=True)
class SubagentStarted:
    # The id of the call that handed the work over, which is how its end is matched to it.
    tool_use_id: str
    agent_name: str
