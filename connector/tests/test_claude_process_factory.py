import asyncio
from pathlib import Path

from fake_approvals import FakeApprovals
from fake_session_ledger import FakeSessionLedger

from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.claude_event import ClaudeEvent
from office_connector.claude_process_factory import ClaudeProcessFactory
from office_connector.orchestrator_mode import OrchestratorMode

FAKE_CLAUDE = Path(__file__).parent / "fake_claude.py"
TIMEOUT_SECONDS = 20


def _factory(
    ledger: FakeSessionLedger | None = None, *, claude: str = "claude", workdir: Path = Path(".")
) -> ClaudeProcessFactory:
    return ClaudeProcessFactory(
        claude, workdir, 1.0, FakeApprovals(), OrchestratorMode.CHAT, ledger or FakeSessionLedger()
    )


def test_chelo_gets_no_agent_flag_and_a_created_agent_does() -> None:
    factory = _factory()
    mailer = factory.prepare("mailer")

    assert "--agent" not in factory.prepare("chelo")
    assert mailer[mailer.index("--agent") + 1] == "mailer"


def test_it_starts_a_working_process_in_the_work_folder(tmp_path: Path) -> None:
    async def scenario() -> ClaudeEvent:
        factory = _factory(claude=str(FAKE_CLAUDE), workdir=tmp_path)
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


def test_each_agent_gets_the_approval_configuration_made_for_it() -> None:
    factory = _factory()

    mailer = factory.prepare("mailer")
    chelo = factory.prepare("chelo")

    assert mailer[mailer.index("--mcp-config") + 1] == "config-for-mailer"
    assert chelo[chelo.index("--mcp-config") + 1] == "config-for-chelo"


def test_the_first_session_of_an_agent_is_new_and_is_remembered() -> None:
    ledger = FakeSessionLedger()

    command = _factory(ledger).prepare("mailer")

    assert command[command.index("--session-id") + 1] == ledger.lookup("mailer")
    assert "--resume" not in command


def test_the_next_session_of_the_same_agent_picks_up_the_conversation() -> None:
    ledger = FakeSessionLedger({"mailer": "old-session"})

    command = _factory(ledger).prepare("mailer")

    assert command[command.index("--resume") + 1] == "old-session"
    assert "--session-id" not in command


def test_a_session_that_cannot_be_resumed_is_forgotten() -> None:
    ledger = FakeSessionLedger({"mailer": "broken"})

    asyncio.run(_factory(ledger).discard("mailer"))

    assert ledger.lookup("mailer") is None
