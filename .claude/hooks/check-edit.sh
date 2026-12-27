#!/bin/bash
# After an edit: run the check that matches the file. Exit 2 shows the problem to Claude.
file=$(jq -r '.tool_input.file_path // empty')
root="$CLAUDE_PROJECT_DIR"
case "$file" in
  "$root"/content/content.json)
    out=$(cd "$root/backend" && .venv/bin/python -c '
import sys
from app.content import ContentError, ContentStore
from app.settings import Settings
try:
    ContentStore(Settings().content_path)
except ContentError as exc:
    sys.exit(str(exc))' 2>&1 && cd ../frontend && npm run -s typecheck 2>&1) ;;
  "$root"/frontend/src/*.ts|"$root"/frontend/src/*.tsx|"$root"/frontend/vite.config.ts|"$root"/frontend/tests/*)
    out=$(cd "$root/frontend" && npm run -s typecheck 2>&1 && npm test -s 2>&1) ;;
  "$root"/backend/*.py)
    out=$(cd "$root/backend" && .venv/bin/python -m pytest -q 2>&1) ;;
  *) exit 0 ;;
esac || { echo "$out" | tail -40 >&2; exit 2; }
