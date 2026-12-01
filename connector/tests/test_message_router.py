import asyncio

from fake_agent_catalog import FakeAgentCatalog
from fake_claude_runner import FakeClaudeRunner
from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_summary import AgentSummary
from office_protocol.agents_list_requested import AgentsListRequested
from office_protocol.agents_listed import AgentsListed
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.session_opened import SessionOpened

from office_connector.agent_already_exists_error import AgentAlreadyExistsError
from office_connector.event_translator import EventTranslator
from office_connector.message_router import MessageRouter


def _router(catalog: FakeAgentCatalog | None = None) -> tuple[MessageRouter, FakeClaudeRunner]:
    runner = FakeClaudeRunner()
    router = MessageRouter(runner, EventTranslator("chelo"), catalog or FakeAgentCatalog())
    return router, runner


def test_a_message_for_chelo_reaches_claude_and_marks_chelo_as_working() -> None:
    router, runner = _router()

    outgoing = asyncio.run(router.handle(ChatMessageSent(agent_id="chelo", text="hi")))

    assert runner.sent == ["hi"]
    assert outgoing == [AgentStatusChanged(agent_id="chelo", status=AgentStatus.WORKING)]


def test_a_second_message_still_reaches_claude() -> None:
    router, runner = _router()

    asyncio.run(router.handle(ChatMessageSent(agent_id="chelo", text="one")))
    outgoing = asyncio.run(router.handle(ChatMessageSent(agent_id="chelo", text="two")))

    assert runner.sent == ["one", "two"]
    assert outgoing == []


def test_a_message_for_another_agent_is_answered_without_reaching_claude() -> None:
    router, runner = _router()

    [reply] = asyncio.run(router.handle(ChatMessageSent(agent_id="builder", text="hi")))

    assert runner.sent == []
    assert isinstance(reply, AgentReplied)
    assert reply.agent_id == "builder"


def _creation_request() -> AgentCreateRequested:
    return AgentCreateRequested(
        name="mailer", description="Writes mail", model="sonnet", instructions="Write mail."
    )


def test_creating_an_agent_confirms_it() -> None:
    catalog = FakeAgentCatalog()
    router, runner = _router(catalog)

    outgoing = asyncio.run(router.handle(_creation_request()))

    assert outgoing == [AgentCreated(agent=AgentSummary(name="mailer", description="Writes mail"))]
    assert runner.sent == []


def test_creating_an_agent_that_already_exists_says_so() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = AgentAlreadyExistsError("mailer")
    router, _ = _router(catalog)

    [failure] = asyncio.run(router.handle(_creation_request()))

    assert isinstance(failure, AgentCreationFailed)
    assert failure.name == "mailer"
    assert "already exists" in failure.reason


def test_an_agent_file_that_cannot_be_written_is_reported_with_the_cause() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = OSError(13, "Permission denied")
    router, _ = _router(catalog)

    [failure] = asyncio.run(router.handle(_creation_request()))

    assert isinstance(failure, AgentCreationFailed)
    assert "Permission denied" in failure.reason


def test_an_error_without_a_description_is_still_reported() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = OSError()
    router, _ = _router(catalog)

    [failure] = asyncio.run(router.handle(_creation_request()))

    assert isinstance(failure, AgentCreationFailed)


def test_the_agent_list_is_sent_when_asked_for() -> None:
    summary = AgentSummary(name="mailer", description="Writes mail")
    router, _ = _router(FakeAgentCatalog([summary]))

    outgoing = asyncio.run(router.handle(AgentsListRequested()))

    assert outgoing == [AgentsListed(agents=(summary,))]


def test_messages_that_are_not_for_the_connector_are_ignored() -> None:
    router, runner = _router()

    assert asyncio.run(router.handle(SessionOpened(pairing_code="abc"))) == []
    assert asyncio.run(router.handle(AgentReplied(agent_id="chelo", text="x"))) == []
    assert runner.sent == []
