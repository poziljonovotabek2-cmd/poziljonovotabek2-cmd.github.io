#!/bin/bash
# Before an edit: refuse files that must not be changed by hand.
file=$(realpath -m -- "$(jq -r '.tool_input.file_path // empty')")
root=$(realpath -- "$CLAUDE_PROJECT_DIR")
case "$file" in
  "$root"/backend/data/*) echo "Blocked: this folder holds private contact messages." >&2; exit 2 ;;
  "$root"/frontend/package-lock.json) echo "Blocked: change package-lock.json with npm, not by hand." >&2; exit 2 ;;
  "$root"/frontend/dist/*) echo "Blocked: dist is built. Edit frontend/src and run npm run build." >&2; exit 2 ;;
esac
