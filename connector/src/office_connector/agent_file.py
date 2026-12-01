import json
import re

from office_protocol.agent_definition import AgentDefinition
from office_protocol.agent_summary import AgentSummary

from office_connector.connector_apps import TOOL_PREFIX, tool_patterns_for

FRONTMATTER = re.compile(r"\A---\r?\n(.*?)\r?\n---\r?\n", re.DOTALL)
BLOCK_SCALAR_MARKERS = frozenset({">", ">-", "|", "|-"})


def render_agent_file(request: AgentDefinition) -> str:
    # JSON quoting is also valid YAML, so a description can hold colons, quotes and new lines.
    lines = [
        "---",
        f"name: {request.name}",
        f"description: {json.dumps(request.description, ensure_ascii=False)}",
    ]
    # No tools line means Claude Code lets the agent inherit every tool.
    if request.tools:
        # The list is closed, so the tools of the agent's connected apps have to be named in it.
        lines.append(
            f"tools: {', '.join([*request.tools, *tool_patterns_for(request.connectors)])}"
        )
    lines.append(f"model: {request.model}")
    if request.max_turns is not None:
        lines.append(f"maxTurns: {request.max_turns}")
    lines += ["---", "", request.instructions, ""]
    return "\n".join(lines)


def parse_agent_summary(text: str, fallback_name: str) -> AgentSummary | None:
    match = FRONTMATTER.match(text)
    if match is None:
        return None
    fields = _fields(match.group(1))
    description = fields.get("description")
    if not description:
        return None
    return AgentSummary(
        name=fields.get("name") or fallback_name,
        description=description,
        model=fields.get("model", ""),
        tools=_chosen_tools(fields.get("tools", "")),
        instructions=text[match.end() :].strip(),
        max_turns=_turn_limit(fields.get("maxTurns")),
    )


def _chosen_tools(line: str) -> tuple[str, ...]:
    # The tools Office added for the connected apps are not ones the person chose.
    tools = (tool.strip() for tool in line.split(","))
    return tuple(tool for tool in tools if tool and not tool.startswith(TOOL_PREFIX))


def _turn_limit(value: str | None) -> int | None:
    # A limit that is not a whole number of 1 or more is not one Office wrote, so it is left out.
    return int(value) if value is not None and value.isdigit() and int(value) >= 1 else None


def _fields(frontmatter: str) -> dict[str, str]:
    fields: dict[str, str] = {}
    lines = frontmatter.splitlines()
    index = 0
    while index < len(lines):
        key, separator, value = lines[index].partition(":")
        index += 1
        if not separator or key.startswith(" "):
            continue
        value = value.strip()
        if value in BLOCK_SCALAR_MARKERS:
            block: list[str] = []
            while index < len(lines) and lines[index].startswith(" "):
                block.append(lines[index].strip())
                index += 1
            value = " ".join(block)
        fields[key.strip()] = _unquote(value)
    return fields


def _unquote(value: str) -> str:
    if len(value) >= 2 and value.startswith('"') and value.endswith('"'):
        try:
            return str(json.loads(value))
        except json.JSONDecodeError:
            return value[1:-1]
    if len(value) >= 2 and value.startswith("'") and value.endswith("'"):
        return value[1:-1].replace("''", "'")
    return value
