from office_connector.agent_settings import DEFAULT_AGENT_SETTINGS, AgentSettings


def test_an_agent_nobody_set_up_is_in_the_first_sector_without_extras() -> None:
    assert (
        AgentSettings(sector=0, connectors=False, fresh_each_task=False) == DEFAULT_AGENT_SETTINGS
    )
