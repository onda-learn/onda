import { readdirSync, readFileSync } from 'node:fs'

// Agents choose a page from its front matter before they read it, so a page without these fields is invisible or mislabelled to them.
const AUDIENCES = ['learner', 'admin', 'operator']
const problems: string[] = []

for (const dir of ['docs/features', 'docs/workflows']) {
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.md') || name === 'README.md') continue
    const path = `${dir}/${name}`
    const front = readFileSync(path, 'utf8').match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? ''
    const field = (key: string) => front.match(new RegExp(`^${key}: *(.+)$`, 'm'))?.[1]?.trim()

    const description = field('description')?.replace(/^"|"$/g, '') ?? ''
    if (!description || description.split(/\s+/).length > 30) problems.push(`${path}: description must be one sentence of at most 30 words`)

    const audience = field('audience')?.match(/^\[(.*)\]$/)?.[1]?.split(',').map((a) => a.trim()) ?? []
    if (audience.length === 0 || audience.some((a) => !AUDIENCES.includes(a))) problems.push(`${path}: audience must be a one-line list from ${AUDIENCES.join(', ')}`)

    if (!['true', 'false'].includes(field('shipped') ?? '')) problems.push(`${path}: shipped must be true or false`)
  }
}

if (problems.length > 0) {
  console.error(`Feature and workflow pages need front matter that agents can read:\n${problems.map((p) => `  ${p}`).join('\n')}`)
  process.exit(1)
}
console.log('Feature and workflow pages carry description, audience and shipped.')
