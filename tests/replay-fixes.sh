#!/usr/bin/env bash
# Replays the property suite against index.html as it was before each fix commit.
# Every test named after a fix must fail on that fix's parent; exits 1 if one passes there.
# Usage: npm run test:replay
set -uo pipefail
cd "$(dirname "$0")/.."
status=0
for fix in 69cd92c 4927150; do
  tmp=$(mktemp --suffix=.html)
  git show "$fix^:index.html" > "$tmp"
  echo "== index.html before $fix ($(git log -1 --format=%s "$fix"))"
  out=$(INDEX_HTML="$tmp" FC_RUNS=${FC_RUNS:-30} node --test tests/*.test.mjs 2>&1 | grep -E '^(not )?ok ')
  rm -f "$tmp"
  echo "$out"
  if ! echo "$out" | grep -q "^not ok [0-9]* - $fix:"; then
    echo "ERROR: no test named for $fix fails before it"; status=1
  fi
  if echo "$out" | grep -q "^ok [0-9]* - $fix:"; then
    echo "ERROR: a test named for $fix passes on the code before the fix"; status=1
  fi
done
exit $status
