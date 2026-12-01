import json
import re

from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary

FRONTMATTER = re.compile(r"\A---\r?\n(.*?)\r?\n---\r?\n", re.DOTALL)
BLOCK_SCALAR_MARKERS = frozenset({">", ">-", "|", "|-"})


def render_agent_file(request: AgentCreateRequested) -> str:
    # JSON quoting is also valid YAML, so a description can hold colons, quotes and new lines.
    lines = [
        "---",
        f"name: {request.name}",
        f"description: {json.dumps(request.description, ensure_ascii=False)}",
    ]
    # No tools line means Claude Code lets the agent inherit every tool.
    if request.tools:
        lines.append(f"tools: {', '.join(request.tools)}")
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
    return AgentSummary(name=fields.get("name") or fallback_name, description=description)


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
