import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parseSkill } from './skills.ts'

// The CI check of ADR-0024 decision 15. Returns one line for each fault, and none when the skills are sound.
type Declared = { key: string; tools: readonly string[]; skills: readonly string[] }

const SCRIPT = /\.(sh|bash|zsh|py|js|mjs|cjs|ts|rb|pl|ps1|bat|cmd)$/

// A skill carries no script and no executable file.
function scriptsIn(dir: string, base = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    const shown = base ? `${base}/${entry.name}` : entry.name
    if (entry.isDirectory()) return entry.name === 'scripts' ? [shown] : scriptsIn(path, shown)
    return SCRIPT.test(entry.name) || (statSync(path).mode & 0o111) !== 0 ? [shown] : []
  })
}

export function checkAgents(agents: Declared[], root: string): string[] {
  const faults: string[] = []
  const skills = new Map<string, ReturnType<typeof parseSkill>>()
  for (const folder of readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const dir = join(root, folder.name)
    for (const script of scriptsIn(dir)) faults.push(`skill ${folder.name} holds a script: ${script}`)
    try {
      const skill = parseSkill(readFileSync(join(dir, 'SKILL.md'), 'utf8'))
      if (skill.name !== folder.name) faults.push(`skill folder ${folder.name} holds a skill named ${skill.name}`)
      skills.set(folder.name, skill)
    } catch (error) {
      faults.push(`skill ${folder.name} cannot be read: ${error instanceof Error ? error.message : error}`)
    }
  }
  for (const agent of agents) {
    for (const name of agent.skills) {
      const skill = skills.get(name)
      if (!skill) faults.push(`agent ${agent.key} lists the missing skill ${name}`)
      else
        for (const tool of skill.tools)
          if (!agent.tools.includes(tool))
            faults.push(`skill ${name} names the tool ${tool}, which agent ${agent.key} does not list`)
    }
  }
  return faults
}
