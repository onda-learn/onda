import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// A skill is a folder with a SKILL.md: Agent Skills front matter, then the instructions (ADR-0024).
export type Skill = { name: string; description: string; tools: string[]; body: string }

// Read from the working directory: both processes start at the repository root.
export const skillsRoot = () => join(process.cwd(), 'server/agents/skills')

export const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/

const unquote = (value: string) => value.replace(/^(["'])(.*)\1$/, '$2')

// Front matter holds `key: value` lines, and one `metadata:` block of indented `key: value` lines. Anything else is refused.
export function parseSkill(text: string): Skill {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replaceAll('\r\n', '\n'))
  if (!match) throw new Error('a skill file starts with front matter')
  const fields: Record<string, string> = {}
  const metadata: Record<string, string> = {}
  let inMetadata = false
  for (const line of match[1]!.split('\n').filter((l) => l.trim())) {
    const field = /^(\s*)([A-Za-z0-9_-]+):\s*(.*)$/.exec(line)
    if (!field) throw new Error(`front matter line is not a field: ${line}`)
    const [, indent, key, value] = field as unknown as [string, string, string, string]
    if (indent) {
      if (!inMetadata) throw new Error(`front matter line is indented outside metadata: ${line}`)
      metadata[key] = unquote(value.trim())
    } else {
      inMetadata = key === 'metadata' && value === ''
      if (!inMetadata) fields[key] = unquote(value.trim())
    }
  }
  const { name, description } = fields
  if (!name || name.length > 64 || !NAME.test(name))
    throw new Error('a skill name is 1 to 64 lowercase letters, digits and single hyphens')
  if (!description || description.length > 1024) throw new Error('a skill description is 1 to 1024 characters')
  return { name, description, tools: (metadata.tools ?? '').split(/\s+/).filter(Boolean), body: match[2]!.trim() }
}

export const hashBody = (body: string) => createHash('sha256').update(body).digest('hex')

export function readSkill(name: string, root = skillsRoot()): Skill {
  if (!NAME.test(name)) throw new Error('not a skill name')
  return parseSkill(readFileSync(join(root, name, 'SKILL.md'), 'utf8'))
}
