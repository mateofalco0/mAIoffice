from pathlib import Path

from office_protocol.agent_create_requested import AgentCreateRequested
from office_protocol.agent_summary import AgentSummary

from office_connector.agent_already_exists_error import AgentAlreadyExistsError
from office_connector.agent_file import parse_agent_summary, render_agent_file
from office_connector.agent_not_found_error import AgentNotFoundError


class AgentFolder:
    """The agents Claude Code reads from a folder such as ~/.claude/agents."""

    def __init__(self, folder: Path) -> None:
        self._folder = folder

    def list_agents(self) -> list[AgentSummary]:
        if not self._folder.is_dir():
            return []
        summaries = (
            parse_agent_summary(path.read_text(encoding="utf-8", errors="replace"), path.stem)
            for path in sorted(self._folder.rglob("*.md"))
        )
        return sorted((summary for summary in summaries if summary), key=lambda s: s.name)

    def create(self, request: AgentCreateRequested) -> AgentSummary:
        # Claude Code loads one agent per name, so a clash anywhere in the folder is a clash.
        if any(agent.name == request.name for agent in self.list_agents()):
            raise AgentAlreadyExistsError(request.name)
        self._folder.mkdir(parents=True, exist_ok=True)
        try:
            # Mode "x" refuses to overwrite, even if the file appeared since the check above.
            with (self._folder / f"{request.name}.md").open("x", encoding="utf-8") as file:
                file.write(render_agent_file(request))
        except FileExistsError as error:
            raise AgentAlreadyExistsError(request.name) from error
        return AgentSummary(name=request.name, description=request.description)

    def dismiss(self, name: str) -> None:
        # Matched by the name inside the file, as Claude Code does, since the file name can differ.
        files = [path for path in self._agent_files() if self._name_of(path) == name]
        if not files:
            raise AgentNotFoundError(name)
        for path in files:
            path.unlink()

    def _agent_files(self) -> list[Path]:
        return sorted(self._folder.rglob("*.md")) if self._folder.is_dir() else []

    @staticmethod
    def _name_of(path: Path) -> str | None:
        summary = parse_agent_summary(path.read_text(encoding="utf-8", errors="replace"), path.stem)
        return summary.name if summary else None
