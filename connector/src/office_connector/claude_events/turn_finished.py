from dataclasses import dataclass


@dataclass(frozen=True)
class TurnFinished:
    is_error: bool
    # Cumulative for the whole session, as Claude Code reports it.
    total_cost_usd: float | None = None
