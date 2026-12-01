from enum import StrEnum


class OrchestratorMode(StrEnum):
    # Chelo can only talk, so whoever gets hold of the connector token can do nothing else.
    CHAT = "chat"
    # Chelo can hand work to the user's agents, which needs tools in its own session.
    DELEGATE = "delegate"
