import { execFileSync, spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const script = resolve(import.meta.dirname, '../upgrade-vercel.sh')
const roots: string[] = []
afterEach(() => roots.splice(0).forEach((root) => rmSync(root, { recursive: true, force: true })))

// One stub body for every outside command: log the call, fail when asked, answer as the real one would.
const stub = `#!/bin/sh
name=$(basename "$0")
echo "$name $*" >> "$LOG"
case "$name $1" in
  "npx "*) [ "$FAIL" = backup ] && exit 1; while [ "$1" != -f ]; do shift; done; echo dump > "$2" ;;
  "docker run") [ "$FAIL" = migrate ] && exit 1 ;;
  "curl "*) echo '{"version":"0.9.0","database":"match"}' ;;
esac
exit 0
`

/** An upstream with v0.8.0 and v0.9.0, and an operator's clone on `production` at v0.8.0 with a bare origin. */
function setup() {
  const root = mkdtempSync(join(tmpdir(), 'onda-upgrade-'))
  roots.push(root)
  const at = (name: string) => join(root, name)
  const [upstream, origin, clone, bin, log] = [at('upstream'), at('origin.git'), at('clone'), at('bin'), at('log')]
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    LOG: log,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.org',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.org',
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: `url.${upstream}.insteadOf`,
    GIT_CONFIG_VALUE_0: 'https://github.com/onda-learn/onda.git',
  }
  const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim()
  const commit = (cwd: string, files: Record<string, string>) => {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(cwd, name), text)
    git(cwd, 'add', '-A')
    git(cwd, 'commit', '-qm', 'change')
  }
  const release = (version: string, changelog: string) => {
    commit(upstream, { 'package.json': `{\n  "version": "${version}"\n}\n`, 'CHANGELOG.md': changelog })
    git(upstream, 'tag', `v${version}`)
  }

  git(root, 'init', '-qb', 'main', upstream)
  writeFileSync(join(upstream, '.gitignore'), '.env\n')
  release('0.8.0', '# Changelog\n\n## 0.8.0\n')
  release('0.9.0', '# Changelog\n\n## 0.9.0\n\n- New quiz.\n\n## 0.8.0\n')
  git(root, 'init', '-qb', 'production', '--bare', origin)
  git(root, 'clone', '-q', upstream, clone)
  git(clone, 'switch', '-qc', 'production', 'v0.8.0')
  commit(clone, { 'vercel.json': '{}\n' })
  git(clone, 'remote', 'set-url', 'origin', origin)
  git(clone, 'push', '-q', 'origin', 'production')
  writeFileSync(join(clone, '.env'), 'DATABASE_URL=postgresql://u:s3cret@db/postgres\n')

  mkdirSync(bin)
  for (const name of ['docker', 'npx', 'curl']) {
    writeFileSync(join(bin, name), stub)
    chmodSync(join(bin, name), 0o755)
  }
  const hook = join(origin, 'hooks/pre-receive')
  writeFileSync(hook, '#!/bin/sh\necho push >> "$LOG"\n[ "$FAIL" != push ]\n')
  chmodSync(hook, 0o755)
  writeFileSync(log, '')

  const run = ({ version = '0.9.0', answer = 'yes', fail = '' } = {}) => {
    const result = spawnSync('/bin/bash', [script, version, 'https://learn.example.org/'], {
      cwd: clone,
      env: { ...env, FAIL: fail },
      input: `${answer}\n`,
      encoding: 'utf8',
    })
    expect(result.stdout + result.stderr).not.toContain('s3cret')
    return result
  }
  const steps = () =>
    readFileSync(log, 'utf8')
      .split('\n')
      .map((line) => (line.startsWith('npx ') ? 'backup' : line.startsWith('docker run ') ? 'migrate' : line))
      .filter((line) => ['backup', 'migrate', 'push'].includes(line))
  const backups = () => readdirSync(root).filter((name) => name.startsWith('onda-backup-'))
  return { root, origin, clone, git, commit, run, steps, backups }
}

const dumps = Array<string>(5).fill('backup')

describe('upgrade-vercel.sh', () => {
  it('backs up, migrates, pushes and waits for the new version', () => {
    const t = setup()
    const result = t.run()
    expect(result.stderr).not.toContain('upgrade:')
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('- New quiz.')
    expect(t.steps()).toEqual([...dumps, 'migrate', 'push'])
    t.git(t.clone, 'merge-base', '--is-ancestor', 'v0.9.0', t.git(t.origin, 'rev-parse', 'production'))
    const backup = String(t.backups()[0])
    expect(backup).toMatch(/^onda-backup-\d{8}T\d{6}Z-before-0\.9\.0$/)
    for (const file of ['roles.sql', 'schema.sql', 'data.sql', 'history_schema.sql', 'history_data.sql'])
      expect(existsSync(join(t.root, backup, file))).toBe(true)
  })

  it.each([
    ['backup', ['backup']],
    ['migrate', [...dumps, 'migrate']],
  ])('stops when the %s fails', (fail, steps) => {
    const t = setup()
    expect(t.run({ fail }).status).toBe(1)
    expect(t.steps()).toEqual(steps)
  })

  it('refuses a conflict before it backs up', () => {
    const t = setup()
    t.commit(t.clone, { 'CHANGELOG.md': '# Ours\n\nmine\n' })
    const result = t.run()
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('CHANGELOG.md')
    expect(t.steps()).toEqual([])
  })

  it('refuses a dirty tree', () => {
    const t = setup()
    writeFileSync(join(t.clone, 'note.txt'), 'x')
    expect(t.run().status).toBe(1)
    expect(t.steps()).toEqual([])
  })

  it('stops on any answer but yes', () => {
    const t = setup()
    expect(t.run({ answer: 'y' }).status).toBe(1)
    expect(t.steps()).toEqual([])
  })

  it('refuses an older version', () => {
    const t = setup()
    t.commit(t.clone, { 'package.json': '{\n  "version": "0.10.0"\n}\n' })
    const result = t.run()
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('no downgrade')
    expect(t.steps()).toEqual([])
  })

  it('succeeds when run again after a failed push', () => {
    const t = setup()
    const failed = t.run({ fail: 'push' })
    expect(failed.status).toBe(1)
    expect(failed.stderr).toContain('push failed')
    expect(failed.stderr).toContain('onda-backup-')
    // Two runs can share a second, and the script never writes into an existing backup.
    for (const name of t.backups()) rmSync(join(t.root, name), { recursive: true })
    expect(t.run().status).toBe(0)
    t.git(t.clone, 'merge-base', '--is-ancestor', 'v0.9.0', t.git(t.origin, 'rev-parse', 'production'))
  })
})
