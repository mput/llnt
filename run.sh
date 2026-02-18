#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

files=$(rg -l '\bllnt\b' . 2>/dev/null || true)

if [ -z "$files" ]; then
  echo "No llnt comments found."
  exit 0
fi

echo "$files" | while IFS= read -r file; do
  bun run "$SCRIPT_DIR/src/llnt.ts" "$file"
done
