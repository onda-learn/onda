import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { plannedInText } from '../server/agents/pages.ts'
import { adrProblems, brokenLinks, liveTables } from './docs-rules.ts'

// Agents choose a page from its front matter before they read it, so a page without these fields is invisible or mislabelled to them.
const AUDIENCES = ['learner', 'admin', 'operator']
const problems: string[] = []

for (const dir of ['docs/features', 'docs/workflows']) {
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.md') || name === 'README.md') continue
    const path = `${dir}/${name}`
    const text = readFileSync(path, 'utf8')
    const front = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? ''
    const field = (key: string) => front.match(new RegExp(`^${key}: *(.+)$`, 'm'))?.[1]?.trim()

    const description = field('description')?.replace(/^"|"$/g, '') ?? ''
    if (!description || description.split(/\s+/).length > 30)
      problems.push(`${path}: description must be one sentence of at most 30 words`)

    const audience =
      field('audience')
        ?.match(/^\[(.*)\]$/)?.[1]
        ?.split(',')
        .map((a) => a.trim()) ?? []
    if (audience.length === 0 || audience.some((a) => !AUDIENCES.includes(a)))
      problems.push(`${path}: audience must be a one-line list from ${AUDIENCES.join(', ')}`)

    if (!['true', 'false'].includes(field('shipped') ?? '')) problems.push(`${path}: shipped must be true or false`)

    // A page that is not shipped never reaches an agent, so it may speak of planned behavior freely.
    if (field('shipped') === 'true')
      for (const line of plannedInText(text.replace(/^---\n[\s\S]*?\n---\n/, '')))
        problems.push(
          `${path}: planned behavior belongs under a heading that starts with Planned, not in: ${line.slice(0, 80)}`,
        )
  }
}

// Installed tooling and planning files are not checked.
const paths = execFileSync(
  'git',
  [
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '*.md',
    ':(exclude)_bmad',
    ':(exclude)_bmad-output',
    ':(exclude).agents',
    ':(exclude).claude',
  ],
  { encoding: 'utf8' },
)
const pages = new Map(
  paths
    .split('\n')
    .filter((path) => path && existsSync(path))
    .map((path) => [path, readFileSync(path, 'utf8')]),
)
problems.push(...brokenLinks(pages, existsSync))

problems.push(...adrProblems(readdirSync('docs/adr'), readFileSync('docs/adr/README.md', 'utf8')))

const migrations = readdirSync('supabase/migrations')
  .filter((name) => name.endsWith('.sql'))
  .sort()
for (const table of liveTables(migrations.map((name) => readFileSync(`supabase/migrations/${name}`, 'utf8')))) {
  const page = `docs/data-models/public/${table.replaceAll('_', '-')}.md`
  if (!existsSync(page)) problems.push(`public.${table} has no page: expected ${page}`)
}

if (problems.length > 0) {
  console.error(`Documentation problems. docs/README.md holds the rules:\n${problems.map((p) => `  ${p}`).join('\n')}`)
  process.exit(1)
}
console.log('Pages carry their front matter, links resolve, ADR numbers are unique and every table has a page.')
