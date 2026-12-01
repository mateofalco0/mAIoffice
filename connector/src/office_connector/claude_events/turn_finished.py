from dataclasses import dataclass


@dataclass(frozen=True)
class TurnFinished:
    is_error: bool
    # Cumulative for the whole session, as Claude Code reports it.
    total_cost_usd: float | None = None
    # What Claude Code says went wrong, when it says anything.
    error_detail: str | None = None
    # The size of the model's context window, when Claude Code says it.
    context_window: int | None = None
