import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkAgents } from '../check-agents.ts'
import { agents } from '../definitions.ts'
import { skillsRoot } from '../skills.ts'

// One skills folder for each test, built from the files given: folder name -> file name -> text.
const fixture = (skills: Record<string, Record<string, string>>) => {
  const root = mkdtempSync(join(tmpdir(), 'check-agents-'))
  for (const [folder, files] of Object.entries(skills)) {
    mkdirSync(join(root, folder), { recursive: true })
    for (const [file, text] of Object.entries(files)) writeFileSync(join(root, folder, file), text)
  }
  return root
}
const skillFile = (name: string, tools = '') =>
  `---\nname: ${name}\ndescription: d\n${tools ? `metadata:\n  tools: ${tools}\n` : ''}---\nBody.\n`
const agent = { key: 'a', tools: ['t1'], skills: ['one'] }
const sound = () => fixture({ one: { 'SKILL.md': skillFile('one', 't1') } })

describe('the skill check', () => {
  it('finds nothing in a sound skills folder', () => {
    expect(checkAgents([agent], sound())).toEqual([])
  })

  it('finds nothing in the skills the repository ships', () => {
    expect(checkAgents(Object.values(agents), skillsRoot())).toEqual([])
  })

  it('fails on a skill folder that holds a script folder', () => {
    const root = sound()
    mkdirSync(join(root, 'one/scripts'))
    expect(checkAgents([agent], root)).toEqual(['skill one holds a script: scripts'])
  })

  it('fails on a script file and on an executable file, and names each', () => {
    const root = fixture({ one: { 'SKILL.md': skillFile('one', 't1'), 'run.sh': 'echo hi', notes: 'text' } })
    chmodSync(join(root, 'one/notes'), 0o755)
    const faults = checkAgents([agent], root)
    expect(faults).toContain('skill one holds a script: run.sh')
    expect(faults).toContain('skill one holds a script: notes')
  })

  it('fails when a skill name differs from its folder', () => {
    const root = fixture({ one: { 'SKILL.md': skillFile('other', 't1') } })
    expect(checkAgents([agent], root)).toContain('skill folder one holds a skill named other')
  })

  it('fails when an agent lists a skill with no folder', () => {
    expect(checkAgents([{ ...agent, skills: ['one', 'gone'] }], sound())).toContain(
      'agent a lists the missing skill gone',
    )
  })

  it('fails when a skill names a tool its agent does not list, and passes when it does', () => {
    const root = fixture({ one: { 'SKILL.md': skillFile('one', 't1 t2') } })
    expect(checkAgents([agent], root)).toContain('skill one names the tool t2, which agent a does not list')
    expect(checkAgents([{ ...agent, tools: ['t1', 't2'] }], root).filter((f) => f.includes('names the tool'))).toEqual(
      [],
    )
  })

  it('fails on a skill file it cannot read', () => {
    const root = fixture({ one: { 'SKILL.md': 'no front matter' } })
    expect(checkAgents([agent], root).join('\n')).toContain('skill one cannot be read')
  })
})
