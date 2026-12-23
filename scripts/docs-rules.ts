import { posix } from 'node:path'

// Pure rules behind check:docs. No git, no files.

const LINK = /\]\(\s*<?([^()\s>]+(?:\([^()\s]*\)[^()\s>]*)*)>?(?:\s+"[^"]*")?\s*\)/g

// Blanks code blocks and keeps the line count.
const withoutCodeBlocks = (text: string) =>
  text.replace(/^( *)(```+|~~~+)[\s\S]*?^ *\2 *$/gm, (block) => block.replace(/[^\n]/g, ''))

// GitHub's anchor for each heading: lowercase, no punctuation, a hyphen for each space, a number on a repeat.
function anchorsOf(text: string): Set<string> {
  const anchors = new Set<string>()
  const seen = new Map<string, number>()
  for (const [, raw = ''] of withoutCodeBlocks(text).matchAll(/^#{1,6} +(.+?) *#*$/gm)) {
    const slug = raw
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
      .replace(/ /g, '-')
    const count = seen.get(slug) ?? 0
    seen.set(slug, count + 1)
    anchors.add(count ? `${slug}-${count}` : slug)
  }
  for (const [, id = ''] of text.matchAll(/<a (?:id|name)="([^"]+)"/g)) anchors.add(id)
  return anchors
}

// Relative links, and `related:` paths in the front matter, that lead to no file or no heading.
// `pages` maps a path to its text. `exists` answers for every other file or folder.
export function brokenLinks(pages: Map<string, string>, exists: (path: string) => boolean): string[] {
  const anchors = new Map<string, Set<string>>()
  const problems: string[] = []
  for (const [page, text] of pages) {
    withoutCodeBlocks(text)
      .split('\n')
      .forEach((line, i) => {
        const related =
          line
            .match(/^related: *\[(.*)\]$/)?.[1]
            ?.split(',')
            .map((p) => p.trim().replace(/^["']|["']$/g, '')) ?? []
        const targets = [...line.replace(/`[^`]*`/g, '').matchAll(LINK)].map((m) => m[1])
        for (const target of [...related, ...targets]) {
          if (!target || /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) continue
          const [path, anchor] = target.split('#')
          const file = path ? posix.normalize(posix.join(posix.dirname(page), decodeURIComponent(path))) : page
          const content = pages.get(file)
          if (content === undefined) {
            if (!exists(file)) problems.push(`${page}:${i + 1}: ${target} does not exist`)
          } else if (anchor) {
            if (!anchors.has(file)) anchors.set(file, anchorsOf(content))
            if (!anchors.get(file)!.has(decodeURIComponent(anchor)))
              problems.push(`${page}:${i + 1}: ${target} names no heading`)
          }
        }
      })
  }
  return problems
}

// Two branches can take the same next number, and the merge keeps both files.
export function adrProblems(files: string[], index: string): string[] {
  const byNumber = new Map<string, string[]>()
  for (const file of files) {
    const number = file.match(/^(\d{4})-.+\.md$/)?.[1]
    if (number) byNumber.set(number, [...(byNumber.get(number) ?? []), file])
  }
  return [...byNumber].flatMap(([number, names]) => [
    ...(names.length > 1 ? [`docs/adr: ${number} is used by ${names.join(' and ')}`] : []),
    ...names.filter((name) => !index.includes(name)).map((name) => `docs/adr/README.md does not list ${name}`),
  ])
}

// The tables of `public` that the migrations, in order, leave in place.
export function liveTables(migrations: string[]): string[] {
  const tables = new Set<string>()
  for (const [, verb = '', name = '', renamed] of migrations
    .join('\n')
    .matchAll(
      /^\s*(create|drop|alter)\s+table\s+(?:if\s+(?:not\s+)?exists\s+)?public\.(\w+)(?:\s+rename\s+to\s+(\w+))?/gim,
    )) {
    if (verb.toLowerCase() === 'create') tables.add(name)
    else if (verb.toLowerCase() === 'drop') tables.delete(name)
    else if (renamed && tables.delete(name)) tables.add(renamed)
  }
  return [...tables].sort()
}
