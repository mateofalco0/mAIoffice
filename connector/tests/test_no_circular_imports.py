import ast
from collections.abc import Mapping
from pathlib import Path

PACKAGE_NAME = "office_connector"
PACKAGE_FOLDER = Path(__file__).parent.parent / "src" / PACKAGE_NAME


def _internal_imports(module_file: Path) -> set[str]:
    tree = ast.parse(module_file.read_text(encoding="utf-8"))
    imported: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module:
            imported.add(node.module)
        elif isinstance(node, ast.Import):
            imported.update(alias.name for alias in node.names)
    return {name for name in imported if name.split(".")[0] == PACKAGE_NAME}


def _import_graph() -> dict[str, set[str]]:
    return {
        ".".join(
            [PACKAGE_NAME, *module_file.relative_to(PACKAGE_FOLDER).with_suffix("").parts]
        ): _internal_imports(module_file)
        for module_file in PACKAGE_FOLDER.rglob("*.py")
        if module_file.stem != "__init__"
    }


def _find_cycle(graph: Mapping[str, set[str]]) -> list[str] | None:
    finished: set[str] = set()

    def visit(module: str, path: list[str]) -> list[str] | None:
        if module in path:
            return [*path[path.index(module) :], module]
        if module in finished:
            return None
        for dependency in sorted(graph.get(module, set())):
            cycle = visit(dependency, [*path, module])
            if cycle:
                return cycle
        finished.add(module)
        return None

    for module in sorted(graph):
        cycle = visit(module, [])
        if cycle:
            return cycle
    return None


def test_the_detector_finds_a_cycle() -> None:
    graph = {"a": {"b"}, "b": {"c"}, "c": {"a"}}

    assert _find_cycle(graph) == ["a", "b", "c", "a"]


def test_the_detector_accepts_a_graph_without_cycles() -> None:
    graph = {"a": {"b", "c"}, "b": {"c"}, "c": set()}

    assert _find_cycle(graph) is None


def test_the_package_has_no_circular_imports() -> None:
    assert _find_cycle(_import_graph()) is None
