import os
import sys

from office_app.cli import main


def run() -> None:
    raise SystemExit(main(sys.argv[1:], os.environ, sys.stdout, sys.stderr))
