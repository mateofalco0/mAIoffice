from enum import StrEnum


class PermissionOutcome(StrEnum):
    ALLOWED = "allowed"
    DENIED = "denied"
    TIMED_OUT = "timed_out"
