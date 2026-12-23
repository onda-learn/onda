import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { migrationOrderProblems } from './migration-order.ts'
import { releasedMigrationProblems } from './release-checks.ts'

// A released migration never changes (ADR-0037). Compares supabase/migrations/ with the newest v*.*.* tag. Needs full git history and tags.
const DIR = 'supabase/migrations'
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

const tag = git('tag', '--list', 'v*.*.*', '--merged', 'HEAD', '--sort=-v:refname')
  .split('\n')
  .find((t) => /^v\d+\.\d+\.\d+$/.test(t))
let atTag: Record<string, string> | null = null
if (tag) {
  atTag = {}
  for (const name of git('ls-tree', '--name-only', `${tag}:${DIR}`).split('\n').filter(Boolean))
    atTag[name] = git('show', `${tag}:${DIR}/${name}`)
}
const now = Object.fromEntries(readdirSync(DIR).map((name) => [name, readFileSync(`${DIR}/${name}`, 'utf8')]))

const problems = releasedMigrationProblems(atTag, now)
if (problems.length > 0) {
  console.error(
    `Released migrations never change (ADR-0037). Compared with ${tag}:\n${problems.map((p) => `  ${DIR}/${p}`).join('\n')}`,
  )
  process.exit(1)
}

// On main itself, compare with the commit before the merge.
const base = git('rev-parse', 'origin/main') === git('rev-parse', 'HEAD') ? 'HEAD^1' : 'origin/main'
const onMain = git('ls-tree', '--name-only', `${base}:${DIR}`).split('\n').filter(Boolean)
const utcNow = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
const order = migrationOrderProblems(
  onMain,
  Object.keys(now).filter((f) => f !== '.gitkeep'),
  utcNow,
)
if (order.length > 0) {
  console.error(
    `Migrations are out of order. Rename each file to a UTC time after the newest on main and not in the future:\n${order.map((p) => `  ${DIR}/${p}`).join('\n')}`,
  )
  process.exit(1)
}
console.log('Migrations are in order.')
console.log(tag ? `Migrations released in ${tag} are unchanged.` : 'No release tag yet. Nothing to compare.')
