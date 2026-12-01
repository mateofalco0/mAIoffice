from office_connector.claude_events.assistant_text import AssistantText
from office_connector.claude_events.thinking import Thinking
from office_connector.claude_events.tool_use import ToolUse
from office_connector.claude_events.turn_finished import TurnFinished

ClaudeEvent = Thinking | ToolUse | AssistantText | TurnFinished
