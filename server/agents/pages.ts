import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Member } from './tool.ts'

// Onda's feature and workflow pages, read by agents (ADR-0025). The worker and the web server both import this file, so it
// uses relative `.ts` imports only.
export type Page = {
  key: string
  title: string
  description: string
  audience: string[]
  shipped: boolean
  body: string
}

const FOLDERS = ['features', 'workflows']
const unquote = (value: string) => value.replace(/^(["'])(.*)\1$/, '$2')
const HEADING = /^(#{1,6})\s+(.*)$/
const FENCE = /^\s*```/

// Calls `fn` on every line with whether it sits in a code block, so a `#` in a diagram is never read as a heading.
const eachLine = (md: string, fn: (line: string, inCode: boolean) => void) => {
  let inCode = false
  for (const line of md.split('\n')) {
    if (FENCE.test(line)) inCode = !inCode
    fn(line, inCode || FENCE.test(line))
  }
}

// A Planned section starts at a heading that begins with `Planned` and ends at the next heading of the same or a higher level.
export function stripPlanned(md: string): string {
  const kept: string[] = []
  let skipLevel = 0
  eachLine(md, (line, inCode) => {
    const heading = inCode ? null : HEADING.exec(line)
    if (heading) {
      const level = heading[1]!.length
      if (skipLevel && level <= skipLevel) skipLevel = 0
      if (!skipLevel && /^Planned/i.test(heading[2]!)) skipLevel = level
    }
    if (!skipLevel) kept.push(line)
  })
  return kept.join('\n')
}

// A link to a file or an anchor leads nowhere for a member, so only its text stays.
export const stripLinks = (md: string) => md.replace(/\[([^\]]*)\]\((?!https?:)[^)]*\)/g, '$1')

// The lines that mark planned behavior in another way than a Planned heading: the word, outside code and link targets.
export function plannedInText(md: string): string[] {
  const found: string[] = []
  eachLine(stripPlanned(md), (line, inCode) => {
    if (!inCode && /\bplanned\b/i.test(stripLinks(line))) found.push(line.trim())
  })
  return found
}

export function parsePage(key: string, text: string): Page {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replaceAll('\r\n', '\n'))
  if (!match) throw new Error(`page ${key} starts with front matter`)
  const field = (name: string) => match[1]!.match(new RegExp(`^${name}: *(.+)$`, 'm'))?.[1]?.trim() ?? ''
  const audience =
    field('audience')
      .match(/^\[(.*)\]$/)?.[1]
      ?.split(',')
      .map((a) => a.trim())
      .filter(Boolean) ?? []
  return {
    key,
    title: unquote(field('title')),
    description: unquote(field('description')),
    audience,
    shipped: field('shipped') === 'true',
    body: match[2]!.trim(),
  }
}

// Every page that is shipped, with its body ready to give to a model. Read once.
export function loadPages(root: string): Page[] {
  return FOLDERS.flatMap((folder) =>
    readdirSync(join(root, folder))
      .filter((name) => name.endsWith('.md') && name !== 'README.md')
      .sort()
      .map((name) => parsePage(`${folder}/${name.slice(0, -3)}`, readFileSync(join(root, folder, name), 'utf8'))),
  )
    .filter((page) => page.shipped)
    .map((page) => ({
      ...page,
      body: stripLinks(stripPlanned(page.body))
        .replace(/\n{3,}/g, '\n\n')
        .trim(),
    }))
}

let cache: Page[] | undefined
// Read from the working directory: both processes start at the repository root.
export const pages = () => (cache ??= loadPages(join(process.cwd(), 'docs')))

// An active member is a learner, and an admin is also an admin. The operator works outside Onda, so no member has that role.
const roles = (member: Member) => (member.isAdmin ? ['learner', 'admin'] : ['learner'])
export function pagesOf(all: Page[], member: Member) {
  const held = new Set(roles(member))
  return all.filter((page) => page.shipped && page.audience.some((a) => held.has(a)))
}

export function readPageOf(all: Page[], member: Member, key: string): { ok: true; content: string } | { ok: false } {
  const page = pagesOf(all, member).find((p) => p.key === key)
  return page ? { ok: true, content: page.body } : { ok: false }
}
