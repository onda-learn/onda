#!/bin/sh
# Reads changed paths on stdin. Exits 0 when one of them can change the packed command-line tool or how CI installs it.
# Run `sh scripts/cli-changed.sh --test` to check the rules.
set -eu

cli_changed() {
  grep -qE '^(cli/|skills/onda/|scripts/(pack-cli|homebrew-formula)\.ts$|scripts/cli-changed\.sh$|LICENSE\.md$|package\.json$|pnpm-(lock|workspace)\.yaml$|\.github/workflows/ci\.yml$)'
}

if [ "${1:-}" = --test ]; then
  yes() { printf '%b' "$1" | cli_changed || { echo "FAIL: expected a change of the tool: $1"; exit 1; }; }
  no() { if printf '%b' "$1" | cli_changed; then echo "FAIL: expected no change of the tool: $1"; exit 1; fi; }
  yes 'cli/src/main.ts\n'
  yes 'app/page.tsx\nskills/onda/SKILL.md\n'
  yes 'scripts/homebrew-formula.ts\n'
  yes 'package.json\n'
  yes 'pnpm-lock.yaml\n'
  yes '.github/workflows/ci.yml\n'
  no ''
  no 'app/page.tsx\nmessages/en.json\n'
  no 'docs/cli/package.json\n'
  no 'server/agents/skills/x.md\n'
  no '.github/workflows/release.yml\n'
  echo 'cli-changed: ok'
  exit 0
fi

cli_changed
