#!/bin/sh
# Reads changed paths on stdin. Exits 0 when every path is planning or documentation that the app does not ship.
# docs/features and docs/workflows ship in the image and agents read them, so they count as code.
# Run `sh scripts/docs-only.sh --test` to check the rules.
set -eu

docs_only() {
  files=$(cat)
  [ -n "$files" ] || return 1
  if printf '%s\n' "$files" | grep -qE '^docs/(features|workflows)/'; then return 1; fi
  if printf '%s\n' "$files" | grep -qvE '^(_bmad-output/|docs/|[^/]+\.md$)'; then return 1; fi
  return 0
}

if [ "${1:-}" = --test ]; then
  yes() { printf '%b' "$1" | docs_only || { echo "FAIL: expected docs only: $1"; exit 1; }; }
  no() { if printf '%b' "$1" | docs_only; then echo "FAIL: expected code: $1"; exit 1; fi; }
  yes '_bmad-output/a/b.md\n'
  yes 'docs/adr/0001-x.md\nREADME.md\n_bmad-output/x.toml\n'
  yes 'docs/README.md\n'
  no ''
  no 'docs/features/courses.md\n'
  no 'docs/adr/0001-x.md\ndocs/workflows/a.md\n'
  no 'server/agents/skills/x.md\n'
  no 'skills/onda/SKILL.md\n'
  no 'README.md\napp/page.tsx\n'
  no '.github/workflows/ci.yml\n'
  no 'package.json\n'
  echo 'docs-only: ok'
  exit 0
fi

docs_only
