import { execFileSync, spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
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

const dockerfile = 'deploy/vercel-worker/Dockerfile'
const from = (image: string) => `FROM ${image}\nCMD ["node", "server/worker/main.ts"]\n`

/** An upstream with v0.8.0 and v0.9.0, and an operator's clone at v0.8.0, on the branch Vercel deploys, with a bare origin. */
function setup(deployed = 'production') {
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
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(cwd, name)), { recursive: true })
      writeFileSync(join(cwd, name), text)
    }
    git(cwd, 'add', '-A')
    git(cwd, 'commit', '-qm', 'change')
  }
  const release = (version: string, changelog: string) => {
    commit(upstream, {
      'package.json': `{\n  "version": "${version}"\n}\n`,
      'CHANGELOG.md': changelog,
      [dockerfile]: from(`ghcr.io/onda-learn/onda:${version}`),
    })
    git(upstream, 'tag', `v${version}`)
  }

  git(root, 'init', '-qb', 'main', upstream)
  writeFileSync(join(upstream, '.gitignore'), '.env\n')
  release('0.8.0', '# Changelog\n\n## 0.8.0\n')
  release('0.9.0', '# Changelog\n\n## 0.9.0\n\n- New quiz.\n\n## 0.8.0\n')
  git(root, 'init', '-qb', deployed, '--bare', origin)
  git(root, 'clone', '-q', upstream, clone)
  git(clone, 'switch', '-qC', deployed, 'v0.8.0')
  const vercel = { git: { deploymentEnabled: { '**': false, [deployed]: true } } }
  commit(clone, { 'vercel.json': `${JSON.stringify(vercel)}\n` })
  git(clone, 'remote', 'set-url', 'origin', origin)
  git(clone, 'push', '-q', 'origin', deployed)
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
  const calls = () => readFileSync(log, 'utf8').split('\n')
  const forget = () => writeFileSync(log, '')
  const steps = () =>
    calls()
      .map((line) => (line.startsWith('npx ') ? 'backup' : line.startsWith('docker run ') ? 'migrate' : line))
      .filter((line) => ['backup', 'migrate', 'push'].includes(line))
  const backups = () => readdirSync(root).filter((name) => name.startsWith('onda-backup-'))
  return { root, origin, clone, git, commit, run, calls, forget, steps, backups }
}

const dumps = Array<string>(5).fill('backup')

describe('upgrade-vercel.sh', () => {
  it('backs up, migrates, pushes and waits for the new version', () => {
    const t = setup()
    const result = t.run()
    expect(result.stderr).not.toContain('upgrade:')
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('- New quiz.')
    expect(result.stdout).toContain('commit as Test <test@example.org>')
    expect(t.steps()).toEqual([...dumps, 'migrate', 'push'])
    for (const call of t.calls().filter((line) => line.startsWith('npx ')))
      expect(call).toContain('supabase@3.7 db dump --remote=postgresql://u:s3cret@db/postgres')
    expect(t.calls()).toContain(
      'docker run --rm --platform linux/amd64 --env-file .env ghcr.io/onda-learn/onda:0.9.0 node server/migrations/main.ts',
    )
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

  it('refuses a branch that Vercel does not deploy', () => {
    const t = setup()
    t.git(t.clone, 'switch', '-qc', 'try')
    t.git(t.clone, 'push', '-q', 'origin', 'try')
    t.forget()
    const result = t.run()
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('vercel.json does not deploy branch try')
    expect(t.steps()).toEqual([])
    expect(t.backups()).toEqual([])
  })

  it('upgrades a deploy branch of any name', () => {
    const t = setup('main')
    expect(t.run().status).toBe(0)
    expect(t.steps()).toEqual([...dumps, 'migrate', 'push'])
  })

  it("uses the image that the organization's merged branch names", () => {
    const t = setup()
    const image = 'registry.example.org/onda:0.9.0-ours'
    t.git(t.clone, 'fetch', '-q', 'https://github.com/onda-learn/onda.git', 'tag', 'v0.9.0')
    t.git(t.clone, 'merge', '-q', '--no-edit', 'v0.9.0')
    t.commit(t.clone, { [dockerfile]: from(image) })
    expect(t.run().status).toBe(0)
    expect(t.calls()).toContain(`docker pull --platform linux/amd64 ${image}`)
    expect(t.calls()).toContain(
      `docker run --rm --platform linux/amd64 --env-file .env ${image} node server/migrations/main.ts`,
    )
  })

  it('succeeds when run again after a failed push, and keeps naming the first backup', () => {
    const t = setup()
    const failed = t.run({ fail: 'push' })
    expect(failed.status).toBe(1)
    expect(failed.stderr).toContain('push failed')
    expect(failed.stderr).toContain('onda-backup-')
    // Two runs can share a second, and the script never writes into an existing backup.
    const age = (stamp: string) => {
      const name = `onda-backup-${stamp}-before-0.9.0`
      const latest = String(t.backups().sort().at(-1))
      renameSync(join(t.root, latest), join(t.root, name))
      return new RegExp(`restore \\S*/${name}, not `)
    }
    const first = age('20200101T000000Z')
    const again = t.run({ fail: 'push' })
    expect(again.stdout).toMatch(first)
    expect(again.stderr).toMatch(first)
    age('20200102T000000Z')
    const done = t.run()
    expect(done.status).toBe(0)
    expect(done.stdout).toMatch(first)
    t.git(t.clone, 'merge-base', '--is-ancestor', 'v0.9.0', t.git(t.origin, 'rev-parse', 'production'))
  })
})
