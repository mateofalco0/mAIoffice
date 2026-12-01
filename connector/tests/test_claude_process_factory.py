import asyncio
from pathlib import Path

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.claude_event import ClaudeEvent
from office_connector.claude_process_factory import ClaudeProcessFactory

FAKE_CLAUDE = Path(__file__).parent / "fake_claude.py"
TIMEOUT_SECONDS = 20


def test_chelo_gets_no_agent_flag_and_a_created_agent_does() -> None:
    factory = ClaudeProcessFactory("claude", Path("."), budget_usd=1.0)

    assert "--agent" not in factory.command_for("chelo")
    assert factory.command_for("mailer")[factory.command_for("mailer").index("--agent") + 1] == (
        "mailer"
    )


def test_it_starts_a_working_process_in_the_work_folder(tmp_path: Path) -> None:
    async def scenario() -> ClaudeEvent:
        factory = ClaudeProcessFactory(str(FAKE_CLAUDE), tmp_path, budget_usd=1.0)
        process = await factory.start("mailer")
        try:
            await process.send("hello")
            async for event in process.events():
                return event
            raise AssertionError("the process said nothing")
        finally:
            await process.close()

    assert asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS)) == AssistantText(
        "echo: hello"
    )
