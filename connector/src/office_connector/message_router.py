from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_dismiss_requested import AgentDismissRequested
from office_protocol.agent_dismissal_failed import AgentDismissalFailed
from office_protocol.agent_dismissed import AgentDismissed
from office_protocol.agent_move_requested import AgentMoveRequested
from office_protocol.agent_replied import AgentReplied
from office_protocol.agent_update_failed import AgentUpdateFailed
from office_protocol.agent_update_requested import AgentUpdateRequested
from office_protocol.agent_updated import AgentUpdated
from office_protocol.agents_list_requested import AgentsListRequested
from office_protocol.agents_listed import AgentsListed
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.conversation_reset import ConversationReset
from office_protocol.conversation_reset_requested import ConversationResetRequested
from office_protocol.message import Message
from office_protocol.orchestrator import ORCHESTRATOR_NAME
from office_protocol.permission_answered import PermissionAnswered
from office_protocol.sector_rename_requested import SectorRenameRequested
from office_protocol.sectors_listed import SectorsListed

from office_connector.agent_already_exists_error import AgentAlreadyExistsError
from office_connector.agent_catalog import AgentCatalog
from office_connector.agent_not_found_error import AgentNotFoundError
from office_connector.agent_sessions import AgentSessions
from office_connector.outgoing_message import OutgoingMessage
from office_connector.permission_answers import PermissionAnswers
from office_connector.sector_full_error import SectorFullError
from office_connector.sector_names import SectorNames

AGENT_NOT_AVAILABLE_REPLY = "There is no agent with that name. Create it first."
ALREADY_EXISTS_REASON = "An agent with that name already exists."
NOT_FOUND_REASON = "There is no agent with that name."
SECTOR_FULL_REASON = "That sector is full: every desk in it is taken."


class MessageRouter:
    def __init__(
        self,
        sessions: AgentSessions,
        catalog: AgentCatalog,
        permissions: PermissionAnswers,
        sector_names: SectorNames,
    ) -> None:
        self._sessions = sessions
        self._catalog = catalog
        self._permissions = permissions
        self._sector_names = sector_names

    async def handle(self, message: Message) -> list[OutgoingMessage]:
        if isinstance(message, ChatMessageSent):
            return await self._chat(message)
        if isinstance(message, AgentCreateRequested):
            return [self._create_agent(message)]
        if isinstance(message, AgentDismissRequested):
            return [await self._dismiss_agent(message)]
        if isinstance(message, ConversationResetRequested):
            return await self._reset_conversation(message)
        if isinstance(message, AgentUpdateRequested):
            return [self._update_agent(message)]
        if isinstance(message, AgentMoveRequested):
            return [self._move_agent(message)]
        if isinstance(message, PermissionAnswered):
            self._permissions.answer(message.request_id, message.allowed)
            return []
        if isinstance(message, AgentsListRequested):
            return [
                AgentsListed(agents=tuple(self._catalog.list_agents())),
                SectorsListed(names=self._sector_names.names()),
            ]
        if isinstance(message, SectorRenameRequested):
            self._sector_names.rename(message.slot, message.name)
            return [SectorsListed(names=self._sector_names.names())]
        return []

    async def _chat(self, message: ChatMessageSent) -> list[OutgoingMessage]:
        if not self._is_known(message.agent_id):
            return [AgentReplied(agent_id=message.agent_id, text=AGENT_NOT_AVAILABLE_REPLY)]
        return await self._sessions.send(message.agent_id, message.text)

    async def _reset_conversation(
        self, request: ConversationResetRequested
    ) -> list[OutgoingMessage]:
        if not self._is_known(request.agent_id):
            return [AgentReplied(agent_id=request.agent_id, text=AGENT_NOT_AVAILABLE_REPLY)]
        await self._sessions.end(request.agent_id)
        return [ConversationReset(agent_id=request.agent_id)]

    def _is_known(self, agent_id: str) -> bool:
        return agent_id == ORCHESTRATOR_NAME or any(
            agent.name == agent_id for agent in self._catalog.list_agents()
        )

    def _create_agent(self, request: AgentCreateRequested) -> OutgoingMessage:
        try:
            return AgentCreated(agent=self._catalog.create(request))
        except AgentAlreadyExistsError:
            return AgentCreationFailed(name=request.name, reason=ALREADY_EXISTS_REASON)
        except SectorFullError:
            return AgentCreationFailed(name=request.name, reason=SECTOR_FULL_REASON)
        except OSError as error:
            cause = error.strerror or type(error).__name__
            return AgentCreationFailed(
                name=request.name, reason=f"The agent file could not be written: {cause}."
            )

    def _update_agent(self, request: AgentUpdateRequested) -> OutgoingMessage:
        try:
            return AgentUpdated(agent=self._catalog.update(request))
        except AgentNotFoundError:
            return AgentUpdateFailed(name=request.name, reason=NOT_FOUND_REASON)
        except SectorFullError:
            return AgentUpdateFailed(name=request.name, reason=SECTOR_FULL_REASON)
        except OSError as error:
            cause = error.strerror or type(error).__name__
            return AgentUpdateFailed(
                name=request.name, reason=f"The agent file could not be rewritten: {cause}."
            )

    def _move_agent(self, request: AgentMoveRequested) -> OutgoingMessage:
        try:
            return AgentUpdated(agent=self._catalog.move(request.name, request.sector))
        except AgentNotFoundError:
            return AgentUpdateFailed(name=request.name, reason=NOT_FOUND_REASON)
        except SectorFullError:
            return AgentUpdateFailed(name=request.name, reason=SECTOR_FULL_REASON)
        except OSError as error:
            cause = error.strerror or type(error).__name__
            return AgentUpdateFailed(
                name=request.name, reason=f"The agent could not be moved: {cause}."
            )

    async def _dismiss_agent(self, request: AgentDismissRequested) -> OutgoingMessage:
        try:
            self._catalog.dismiss(request.name)
        except AgentNotFoundError:
            return AgentDismissalFailed(name=request.name, reason=NOT_FOUND_REASON)
        except OSError as error:
            cause = error.strerror or type(error).__name__
            return AgentDismissalFailed(
                name=request.name, reason=f"The agent file could not be deleted: {cause}."
            )
        await self._sessions.end(request.name)
        return AgentDismissed(name=request.name)
