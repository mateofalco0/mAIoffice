from dataclasses import dataclass


@dataclass(frozen=True)
class PermissionDecision:
    allowed: bool
    # Why a request was refused, so Claude can tell the user instead of retrying blindly.
    message: str | None = None
