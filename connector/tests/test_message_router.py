import asyncio

from fake_agent_catalog import FakeAgentCatalog
from fake_permission_answers import FakePermissionAnswers
from fake_sessions import FakeSessions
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
from office_protocol.permission_answered import PermissionAnswered
from office_protocol.session_opened import SessionOpened

from office_connector.agent_already_exists_error import AgentAlreadyExistsError
from office_connector.message_router import MessageRouter


def _router(catalog: FakeAgentCatalog | None = None) -> tuple[MessageRouter, FakeSessions]:
    sessions = FakeSessions()
    return MessageRouter(sessions, catalog or FakeAgentCatalog(), FakePermissionAnswers()), sessions


def test_a_message_for_chelo_goes_to_chelos_session() -> None:
    router, sessions = _router()

    outgoing = asyncio.run(router.handle(ChatMessageSent(agent_id="chelo", text="hi")))

    assert sessions.sent == [("chelo", "hi")]
    assert outgoing == [AgentStatusChanged(agent_id="chelo", status=AgentStatus.WORKING)]


def test_a_message_for_an_agent_the_user_created_goes_to_its_own_session() -> None:
    summary = AgentSummary(name="mailer", description="Writes mail")
    router, sessions = _router(FakeAgentCatalog([summary]))

    outgoing = asyncio.run(router.handle(ChatMessageSent(agent_id="mailer", text="go")))

    assert sessions.sent == [("mailer", "go")]
    assert outgoing == [AgentStatusChanged(agent_id="mailer", status=AgentStatus.WORKING)]


def test_a_message_for_an_agent_that_does_not_exist_is_answered_without_a_session() -> None:
    router, sessions = _router()

    [reply] = asyncio.run(router.handle(ChatMessageSent(agent_id="ghost", text="hi")))

    assert sessions.sent == []
    assert isinstance(reply, AgentReplied)
    assert reply.agent_id == "ghost"


def _creation_request() -> AgentCreateRequested:
    return AgentCreateRequested(
        name="mailer", description="Writes mail", model="sonnet", instructions="Write mail."
    )


def test_creating_an_agent_confirms_it() -> None:
    router, sessions = _router(FakeAgentCatalog())

    outgoing = asyncio.run(router.handle(_creation_request()))

    assert outgoing == [AgentCreated(agent=AgentSummary(name="mailer", description="Writes mail"))]
    assert sessions.sent == []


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
    router, sessions = _router()

    assert asyncio.run(router.handle(SessionOpened(account="ana@example.com"))) == []
    assert asyncio.run(router.handle(AgentReplied(agent_id="chelo", text="x"))) == []
    assert sessions.sent == []


def test_the_users_answer_to_a_permission_goes_to_the_permission_broker() -> None:
    answers = FakePermissionAnswers()
    router = MessageRouter(FakeSessions(), FakeAgentCatalog(), answers)

    outgoing = asyncio.run(router.handle(PermissionAnswered(request_id="r-1", allowed=True)))

    assert answers.answered == [("r-1", True)]
    assert outgoing == []
