from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_replied import AgentReplied
from office_protocol.agents_list_requested import AgentsListRequested
from office_protocol.agents_listed import AgentsListed
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.message import Message
from office_protocol.orchestrator import ORCHESTRATOR_NAME
from office_protocol.permission_answered import PermissionAnswered

from office_connector.agent_already_exists_error import AgentAlreadyExistsError
from office_connector.agent_catalog import AgentCatalog
from office_connector.agent_sessions import AgentSessions
from office_connector.outgoing_message import OutgoingMessage
from office_connector.permission_answers import PermissionAnswers

AGENT_NOT_AVAILABLE_REPLY = "There is no agent with that name. Create it first."
ALREADY_EXISTS_REASON = "An agent with that name already exists."


class MessageRouter:
    def __init__(
        self, sessions: AgentSessions, catalog: AgentCatalog, permissions: PermissionAnswers
    ) -> None:
        self._sessions = sessions
        self._catalog = catalog
        self._permissions = permissions

    async def handle(self, message: Message) -> list[OutgoingMessage]:
        if isinstance(message, ChatMessageSent):
            return await self._chat(message)
        if isinstance(message, AgentCreateRequested):
            return [self._create_agent(message)]
        if isinstance(message, PermissionAnswered):
            self._permissions.answer(message.request_id, message.allowed)
            return []
        if isinstance(message, AgentsListRequested):
            return [AgentsListed(agents=tuple(self._catalog.list_agents()))]
        return []

    async def _chat(self, message: ChatMessageSent) -> list[OutgoingMessage]:
        known = message.agent_id == ORCHESTRATOR_NAME or any(
            agent.name == message.agent_id for agent in self._catalog.list_agents()
        )
        if not known:
            return [AgentReplied(agent_id=message.agent_id, text=AGENT_NOT_AVAILABLE_REPLY)]
        return await self._sessions.send(message.agent_id, message.text)

    def _create_agent(self, request: AgentCreateRequested) -> OutgoingMessage:
        try:
            return AgentCreated(agent=self._catalog.create(request))
        except AgentAlreadyExistsError:
            return AgentCreationFailed(name=request.name, reason=ALREADY_EXISTS_REASON)
        except OSError as error:
            cause = error.strerror or type(error).__name__
            return AgentCreationFailed(
                name=request.name, reason=f"The agent file could not be written: {cause}."
            )
