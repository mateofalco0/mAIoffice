#!/usr/bin/env bash
# Builds the web app and puts it inside the maioffice package, so one command can serve it.
set -euo pipefail
cd "$(dirname "$0")/.."

(cd web && { [ -d node_modules ] || npm ci; } && npm run build)
rm -rf app/src/office_app/static
cp -R web/dist app/src/office_app/static
echo "Built the web app into app/src/office_app/static"
