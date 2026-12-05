#!/usr/bin/env bash
# Replays the property suite against index.html as it was before each fix commit.
# Every test named after a fix should fail on that fix's parent. Usage: tests/replay-fixes.sh
set -uo pipefail
cd "$(dirname "$0")/.."
for fix in 69cd92c 4927150; do
  tmp=$(mktemp --suffix=.html)
  git show "$fix^:index.html" > "$tmp"
  echo "== index.html before $fix ($(git log -1 --format=%s "$fix"))"
  INDEX_HTML="$tmp" FC_RUNS=${FC_RUNS:-30} node --test tests/*.test.mjs 2>&1 | grep -E '^(not )?ok '
  rm -f "$tmp"
done
