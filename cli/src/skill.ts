import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { invalid } from './errors.ts'

const shipped = fileURLToPath(new URL('../skill', import.meta.url))

function isOurs(target: string) {
  try {
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(join(target, 'SKILL.md'), 'utf8'))?.[1]
    return /^name:[ \t]*["']?onda["']?[ \t]*\r?$/m.test(head ?? '')
  } catch {
    return false
  }
}

export function installSkill({
  source = shipped,
  home = homedir(),
  dir,
}: { source?: string; home?: string; dir?: string } = {}) {
  const bases = dir ? [resolve(dir)] : [join(home, '.agents', 'skills')]
  if (!dir && existsSync(join(home, '.claude'))) bases.push(join(home, '.claude', 'skills'))
  const targets = bases.map((base) => join(base, 'onda'))

  // Every target is checked before the first is touched.
  const foreign = targets.find((target) => existsSync(target) && !isOurs(target))
  if (foreign)
    throw invalid(`${foreign} was not written by this tool. Move it away, or name another folder with --dir.`)
  if (!existsSync(join(source, 'SKILL.md'))) throw invalid('This copy of the tool holds no skill. Install it again.')

  for (const target of targets) {
    rmSync(target, { recursive: true, force: true })
    mkdirSync(target, { recursive: true })
    cpSync(source, target, { recursive: true })
  }
  return targets
}
