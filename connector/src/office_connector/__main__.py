import os
import sys

from office_connector.cli import main

raise SystemExit(main(sys.argv[1:], os.environ, sys.stdout, sys.stderr))
