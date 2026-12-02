import asyncio

import pytest
from fake_agent_catalog import FakeAgentCatalog
from fake_permission_answers import FakePermissionAnswers
from fake_sector_names import FakeSectorNames
from fake_sessions import FakeSessions
from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_dismiss_requested import AgentDismissRequested
from office_protocol.agent_dismissal_failed import AgentDismissalFailed
from office_protocol.agent_dismissed import AgentDismissed
from office_protocol.agent_move_requested import AgentMoveRequested
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_status import AgentStatus
from office_protocol.agent_status_changed import AgentStatusChanged
from office_protocol.agent_summary import AgentSummary
from office_protocol.agent_update_failed import AgentUpdateFailed
from office_protocol.agent_update_requested import AgentUpdateRequested
from office_protocol.agent_updated import AgentUpdated
from office_protocol.agents_list_requested import AgentsListRequested
from office_protocol.agents_listed import AgentsListed
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.conversation_reset import ConversationReset
from office_protocol.conversation_reset_requested import ConversationResetRequested
from office_protocol.permission_answered import PermissionAnswered
from office_protocol.sector_rename_requested import SectorRenameRequested
from office_protocol.sectors_listed import SectorsListed
from office_protocol.session_opened import SessionOpened

from office_connector.agent_already_exists_error import AgentAlreadyExistsError
from office_connector.agent_not_found_error import AgentNotFoundError
from office_connector.message_router import MessageRouter
from office_connector.sector_full_error import SectorFullError

ROOM_NAMES = ("Development", "Inbox", "Documents", "General")


def _router(catalog: FakeAgentCatalog | None = None) -> tuple[MessageRouter, FakeSessions]:
    sessions = FakeSessions()
    router = MessageRouter(
        sessions, catalog or FakeAgentCatalog(), FakePermissionAnswers(), FakeSectorNames()
    )
    return router, sessions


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


def test_the_agent_list_and_the_room_names_are_sent_when_asked_for() -> None:
    summary = AgentSummary(name="mailer", description="Writes mail")
    router, _ = _router(FakeAgentCatalog([summary]))

    outgoing = asyncio.run(router.handle(AgentsListRequested()))

    assert outgoing == [AgentsListed(agents=(summary,)), SectorsListed(names=ROOM_NAMES)]


def test_renaming_a_room_answers_with_all_the_names() -> None:
    router, _ = _router()

    outgoing = asyncio.run(router.handle(SectorRenameRequested(slot=1, name="Marketing")))

    assert outgoing == [SectorsListed(names=("Development", "Marketing", "Documents", "General"))]


def test_creating_an_agent_in_a_full_room_says_so() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = SectorFullError(0)
    router, _ = _router(catalog)

    [failure] = asyncio.run(router.handle(_creation_request()))

    assert isinstance(failure, AgentCreationFailed)
    assert "full" in failure.reason


def test_messages_that_are_not_for_the_connector_are_ignored() -> None:
    router, sessions = _router()

    assert asyncio.run(router.handle(SessionOpened(account="ana@example.com"))) == []
    assert asyncio.run(router.handle(AgentReplied(agent_id="chelo", text="x"))) == []
    assert sessions.sent == []


def test_the_users_answer_to_a_permission_goes_to_the_permission_broker() -> None:
    answers = FakePermissionAnswers()
    router = MessageRouter(FakeSessions(), FakeAgentCatalog(), answers, FakeSectorNames())

    outgoing = asyncio.run(router.handle(PermissionAnswered(request_id="r-1", allowed=True)))

    assert answers.answered == [("r-1", True)]
    assert outgoing == []


def test_dismissing_an_agent_removes_it_and_closes_its_conversation() -> None:
    summary = AgentSummary(name="mailer", description="Writes mail")
    catalog = FakeAgentCatalog([summary])
    router, sessions = _router(catalog)

    outgoing = asyncio.run(router.handle(AgentDismissRequested(name="mailer")))

    assert outgoing == [AgentDismissed(name="mailer")]
    assert catalog.agents == []
    assert sessions.ended == ["mailer"]


def test_dismissing_an_agent_that_does_not_exist_says_so_and_closes_nothing() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = AgentNotFoundError("mailer")
    router, sessions = _router(catalog)

    [failure] = asyncio.run(router.handle(AgentDismissRequested(name="mailer")))

    assert isinstance(failure, AgentDismissalFailed)
    assert failure.name == "mailer"
    assert "no agent" in failure.reason
    assert sessions.ended == []


def test_an_agent_file_that_cannot_be_deleted_is_reported_and_its_conversation_is_kept() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = OSError(13, "Permission denied")
    router, sessions = _router(catalog)

    [failure] = asyncio.run(router.handle(AgentDismissRequested(name="mailer")))

    assert isinstance(failure, AgentDismissalFailed)
    assert "Permission denied" in failure.reason
    assert sessions.ended == []


def test_a_deletion_error_without_a_description_is_still_reported() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = OSError()
    router, _ = _router(catalog)

    [failure] = asyncio.run(router.handle(AgentDismissRequested(name="mailer")))

    assert isinstance(failure, AgentDismissalFailed)


def test_starting_a_fresh_conversation_closes_the_session_and_says_so() -> None:
    summary = AgentSummary(name="mailer", description="Writes mail")
    router, sessions = _router(FakeAgentCatalog([summary]))

    outgoing = asyncio.run(router.handle(ConversationResetRequested(agent_id="mailer")))

    assert outgoing == [ConversationReset(agent_id="mailer")]
    assert sessions.ended == ["mailer"]


def test_chelo_can_start_a_fresh_conversation_too() -> None:
    router, sessions = _router()

    outgoing = asyncio.run(router.handle(ConversationResetRequested(agent_id="chelo")))

    assert outgoing == [ConversationReset(agent_id="chelo")]
    assert sessions.ended == ["chelo"]


def test_a_fresh_conversation_with_an_agent_that_does_not_exist_is_answered_without_a_session() -> (
    None
):
    router, sessions = _router()

    [reply] = asyncio.run(router.handle(ConversationResetRequested(agent_id="ghost")))

    assert isinstance(reply, AgentReplied)
    assert reply.agent_id == "ghost"
    assert sessions.ended == []


def _teaching() -> AgentUpdateRequested:
    return AgentUpdateRequested(
        name="mailer",
        description="Writes better",
        model="haiku",
        instructions="Be brief.",
        sector=2,
    )


def test_teaching_an_agent_answers_with_the_agent_as_it_is_now() -> None:
    catalog = FakeAgentCatalog([AgentSummary(name="mailer", description="Writes mail")])
    router, sessions = _router(catalog)

    outgoing = asyncio.run(router.handle(_teaching()))

    assert outgoing == [
        AgentUpdated(agent=AgentSummary(name="mailer", description="Writes better", sector=2))
    ]
    assert sessions.ended == []


def test_teaching_an_agent_that_does_not_exist_says_so() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = AgentNotFoundError("mailer")
    router, _ = _router(catalog)

    [failure] = asyncio.run(router.handle(_teaching()))

    assert isinstance(failure, AgentUpdateFailed)
    assert "no agent" in failure.reason


def test_teaching_an_agent_into_a_full_sector_says_so() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = SectorFullError(2)
    router, _ = _router(catalog)

    [failure] = asyncio.run(router.handle(_teaching()))

    assert isinstance(failure, AgentUpdateFailed)
    assert "full" in failure.reason


def test_an_agent_file_that_cannot_be_rewritten_is_reported_with_the_cause() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = OSError(13, "Permission denied")
    router, _ = _router(catalog)

    [failure] = asyncio.run(router.handle(_teaching()))

    assert isinstance(failure, AgentUpdateFailed)
    assert "Permission denied" in failure.reason


def test_a_rewrite_error_without_a_description_is_still_reported() -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = OSError()
    router, _ = _router(catalog)

    [failure] = asyncio.run(router.handle(_teaching()))

    assert isinstance(failure, AgentUpdateFailed)


def test_moving_an_agent_answers_with_the_agent_in_its_new_sector() -> None:
    catalog = FakeAgentCatalog([AgentSummary(name="mailer", description="Writes mail")])
    router, sessions = _router(catalog)

    outgoing = asyncio.run(router.handle(AgentMoveRequested(name="mailer", sector=3)))

    assert outgoing == [
        AgentUpdated(agent=AgentSummary(name="mailer", description="Writes mail", sector=3))
    ]
    assert sessions.ended == []


@pytest.mark.parametrize(
    ("failure", "reason"),
    [
        (AgentNotFoundError("mailer"), "no agent"),
        (SectorFullError(3), "full"),
        (OSError(13, "Permission denied"), "Permission denied"),
        (OSError(), "OSError"),
    ],
)
def test_a_move_that_cannot_be_done_says_why(failure: Exception, reason: str) -> None:
    catalog = FakeAgentCatalog()
    catalog.failure = failure
    router, _ = _router(catalog)

    [answer] = asyncio.run(router.handle(AgentMoveRequested(name="mailer", sector=3)))

    assert isinstance(answer, AgentUpdateFailed)
    assert reason in answer.reason
