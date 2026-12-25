#!/usr/bin/env bash
# Moves an operator's Vercel clone to a release: docs/operator-guide/run-onda-on-vercel.md.
# Also runs as `bash <(git show vX.Y.Z:scripts/upgrade-vercel.sh)`, so it never reads its own path.
set -euo pipefail

die() {
  echo "upgrade: $*" >&2
  exit 1
}

older() {
  local IFS=. i
  local -a a b
  read -r -a a <<<"$1"
  read -r -a b <<<"$2"
  for i in 0 1 2; do
    ((10#${a[i]} < 10#${b[i]})) && return 0
    ((10#${a[i]} > 10#${b[i]})) && return 1
  done
  return 1
}

# A function, because the merge can rewrite this file while bash is still reading it.
main() {
  local version="${1:-}" url="${2:-}" usage='usage: upgrade-vercel.sh X.Y.Z https://your-address'
  while [[ $url == */ ]]; do url=${url%/}; done
  [[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && $url == https://?* ]] || die "$usage"
  local tool
  for tool in git docker node npx curl; do
    command -v "$tool" >/dev/null || die "$tool is not installed"
  done
  docker info >/dev/null 2>&1 || die 'Docker is not running'

  local root branch database_url
  root=$(git rev-parse --show-toplevel 2>/dev/null) || die 'run this inside your clone'
  cd "$root"
  [[ -f .env ]] || die ".env is missing in $root"
  database_url=$(sed -n 's/^DATABASE_URL=//p' .env | tail -n 1)
  [[ -n $database_url ]] || die 'DATABASE_URL is empty in .env'
  git check-ignore -q .env || die '.env is not ignored by git'
  git ls-files --error-unmatch vercel.json >/dev/null 2>&1 || die 'vercel.json is not committed'
  branch=$(git symbolic-ref -q --short HEAD) || die 'no branch is checked out'
  # A push to any other branch deploys nothing, after the database has already changed.
  node -e 'process.exit(JSON.parse(require("fs").readFileSync("vercel.json")).git?.deploymentEnabled?.[process.argv[1]] === true ? 0 : 1)' "$branch" ||
    die "vercel.json does not deploy branch $branch; switch to the branch that Vercel deploys"
  [[ -z $(git status --porcelain) ]] || die 'commit or remove your local changes first'

  git fetch -q origin "$branch" || die "could not fetch $branch from origin"
  git merge-base --is-ancestor FETCH_HEAD HEAD || die "origin/$branch has commits you lack; pull first"

  local tag="v$version" current
  git fetch -q https://github.com/onda-learn/onda.git tag "$tag" || die "could not fetch release $tag"
  current=$(git show HEAD:package.json | sed -n 's/^ *"version": *"\([0-9.]*\).*/\1/p' | head -n 1)
  [[ -n $current ]] || die 'package.json has no version'
  if older "$version" "$current"; then
    die "you run $current; there is no downgrade to $version"
  fi

  local out status=0
  out=$(git merge-tree --write-tree --name-only --no-messages HEAD "$tag") || status=$?
  [[ $status != 1 ]] || die "$tag conflicts with your branch in: $(sed 1d <<<"$out" | tr '\n' ' ')"
  [[ $status == 0 ]] || die 'could not check for conflicts; this needs git 2.38 or later'

  # From the merged tree: an organization that changes Onda names its own image there (ADR-0041).
  local image
  image=$(git show "${out%%$'\n'*}:deploy/vercel-worker/Dockerfile" | sed -n 's/^FROM \([^ ]*\).*/\1/p' | head -n 1) || true
  [[ -n $image ]] || die "$tag names no image in deploy/vercel-worker/Dockerfile"
  docker pull --platform linux/amd64 "$image" || die "could not pull $image"

  local author
  author=$(git var GIT_AUTHOR_IDENT) || die 'git has no name and email to commit with'

  git diff --no-color --no-ext-diff "HEAD...$tag" -- CHANGELOG.md | sed -n '/^+++/d; s/^+//p'
  local answer=
  echo
  echo "About to upgrade branch $branch ($url) to $version."
  # Vercel refuses the push only after the database has changed, so the operator checks the author first.
  echo "Git will commit as ${author%>*}>. For a private repository, Vercel deploys only commits of its team members."
  echo 'Type yes if that author can deploy, and you read the upgrade notes, set new settings in .env and in Vercel, and backed up the Storage files:'
  read -r answer || true
  [[ $answer == yes ]] || die 'stopped; nothing was changed'

  local backup mask dir restore='' state='the database and your branch are unchanged'
  backup="$(dirname "$root")/onda-backup-$(date -u +%Y%m%dT%H%M%SZ)-before-$version"
  # A run that reached the migration may have changed the database, so only its backup predates the upgrade.
  # The names sort by time, so the first match is the oldest.
  for dir in "$(dirname "$root")"/onda-backup-*-before-"$version"; do
    [[ -f $dir/migration-started ]] || continue
    restore="To go back, restore $dir, not $backup: an earlier run had already started the migration."
    state="this run changed nothing. $restore"
    break
  done
  mask=$(umask)
  umask 077
  mkdir "$backup" || die "could not create $backup"
  dump() {
    local file="$backup/$1"
    shift
    # npx must not read the answers that a caller pipes in.
    npx --yes supabase@3.7 db dump --remote="$database_url" "$@" -f "$file" </dev/null && [[ -s $file ]] ||
      die "database backup failed at ${file##*/}; $state"
  }
  dump roles.sql --role-only
  dump schema.sql
  dump data.sql --data-only --use-copy
  # The dumps above skip the migration history, and a restore without it cannot be migrated or pass the health check.
  dump history_schema.sql --schema supabase_migrations
  dump history_data.sql --data-only --use-copy --schema supabase_migrations
  umask "$mask"
  echo "Database backup: $backup"
  [[ -z $restore ]] || echo "$restore"

  local after="${restore:-The backup is in $backup.} Running the same command again is safe."
  : >"$backup/migration-started"
  docker run --rm --platform linux/amd64 --env-file .env "$image" node server/migrations/main.ts ||
    die "database migration failed. $after"
  git merge --no-edit "$tag" || die "merge failed. $after"
  git push origin "HEAD:$branch" || die "push failed. $after"

  echo "Waiting for Vercel to serve $version ..."
  local health deadline=$((SECONDS + 1200))
  until health=$(curl -fsS --max-time 10 "$url/api/health" 2>/dev/null) &&
    [[ $health == *"\"version\":\"$version\""* && $health == *'"database":"match"'* ]]; do
    ((SECONDS < deadline)) ||
      die "$url did not serve $version in 20 minutes; check the Vercel deployment and its log. $after"
    sleep 15
  done
  echo "Onda $version is live. On the Daemons page, check that one worker runs and its log says: worker ready"
}

# One line with exit: bash reads nothing more from a file the merge may have changed.
main "$@"; exit
