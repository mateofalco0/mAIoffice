from office_protocol.non_empty_text import NonEmptyText
from office_protocol.office_message import OfficeMessage


# Not a message by itself: it is the part of agents_listed and agent_created that describes one
# agent, and it shares the message configuration (frozen, strict, defaults required).
class AgentSummary(OfficeMessage):
    name: NonEmptyText
    description: NonEmptyText
