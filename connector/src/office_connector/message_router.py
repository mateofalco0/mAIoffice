from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_created import AgentCreated
from office_protocol.agent_creation_failed import AgentCreationFailed
from office_protocol.agent_replied import AgentReplied
from office_protocol.agents_list_requested import AgentsListRequested
from office_protocol.agents_listed import AgentsListed
from office_protocol.chat_message_sent import ChatMessageSent
from office_protocol.message import Message
from office_protocol.orchestrator import ORCHESTRATOR_NAME

from office_connector.agent_already_exists_error import AgentAlreadyExistsError
from office_connector.agent_catalog import AgentCatalog
from office_connector.claude_runner import ClaudeRunner
from office_connector.event_translator import EventTranslator
from office_connector.outgoing_message import OutgoingMessage

AGENT_NOT_AVAILABLE_REPLY = "I am not available yet: for now only chelo can chat."
ALREADY_EXISTS_REASON = "An agent with that name already exists."


class MessageRouter:
    def __init__(
        self, runner: ClaudeRunner, translator: EventTranslator, catalog: AgentCatalog
    ) -> None:
        self._runner = runner
        self._translator = translator
        self._catalog = catalog

    async def handle(self, message: Message) -> list[OutgoingMessage]:
        if isinstance(message, ChatMessageSent):
            if message.agent_id != ORCHESTRATOR_NAME:
                return [AgentReplied(agent_id=message.agent_id, text=AGENT_NOT_AVAILABLE_REPLY)]
            # Marked as working first, so a failure to reach Claude cannot leave chelo idle.
            started = self._translator.begin_turn()
            await self._runner.send(message.text)
            return started
        if isinstance(message, AgentCreateRequested):
            return [self._create_agent(message)]
        if isinstance(message, AgentsListRequested):
            return [AgentsListed(agents=tuple(self._catalog.list_agents()))]
        return []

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
