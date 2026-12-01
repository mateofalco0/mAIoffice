from pathlib import Path

# Where the build script puts the web app inside the installed program.
PACKAGED_WEB_DIR = Path(__file__).parent / "static"


def find_web_dir(chosen: Path | None) -> Path | None:
    """The folder holding the built web app, or none when it has not been built."""
    candidate = chosen if chosen is not None else PACKAGED_WEB_DIR
    return candidate if (candidate / "index.html").is_file() else None
