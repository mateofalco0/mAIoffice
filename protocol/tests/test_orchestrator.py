from office_protocol.orchestrator import ORCHESTRATOR_NAME


def test_the_orchestrator_is_called_chelo() -> None:
    assert ORCHESTRATOR_NAME == "chelo"
