from office_protocol.agent_status import AgentStatus


def test_status_values_are_the_wire_names() -> None:
    assert [status.value for status in AgentStatus] == ["idle", "working", "waiting_for_input"]
