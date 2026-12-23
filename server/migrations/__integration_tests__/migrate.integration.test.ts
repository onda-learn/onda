import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import postgres from 'postgres'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { migrate } from '@/server/migrations/migrate'
import { versionReport } from '@/server/privileged/database-version'
import { localStack } from '@/tests/support/stack'

const stack = localStack()
const sql = postgres(stack.dbUrl, { max: 4, onnotice: () => {} })
afterAll(() => sql.end())

const realDir = join(process.cwd(), 'supabase/migrations')
const OK = '29990101000000_onda_migrate_probe.sql'
const BAD = '29990101000001_onda_migrate_bad.sql'
const dirs: string[] = []

// The real files plus the given extra ones.
function withExtras(extras: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'onda-migrations-'))
  dirs.push(dir)
  cpSync(realDir, dir, { recursive: true })
  for (const [file, text] of Object.entries(extras)) writeFileSync(join(dir, file), text)
  return dir
}
const command = (dir: string) =>
  spawnSync('node', ['server/migrations/main.ts', dir], {
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: stack.dbUrl },
  })

afterEach(async () => {
  await sql`delete from supabase_migrations.schema_migrations where version like '2998%' or version like '2999%'`
  await sql`drop table if exists public.onda_migrate_probe`
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

const count = async () => Number((await sql`select count(*) from supabase_migrations.schema_migrations`)[0]!.count)

describe('db:migrate', () => {
  it('applies nothing on a second run (E12-REQ-11)', () => {
    command(realDir)
    const second = command(realDir)
    expect(second.status).toBe(0)
    expect(second.stdout).toContain('nothing to apply')
    expect(second.stdout + second.stderr).not.toContain(stack.dbUrl)
  })

  it('records the valid file, names the invalid one and exits with an error (E12-REQ-13)', async () => {
    const dir = withExtras({ [OK]: 'create table public.onda_migrate_probe (id int);', [BAD]: 'this is not sql;' })
    const run = command(dir)
    expect(run.status).toBe(1)
    expect(run.stdout).toContain(OK)
    expect(run.stderr).toContain(BAD)
    expect(run.stderr).not.toContain(stack.dbUrl)
    const rows = await sql`select version, name from supabase_migrations.schema_migrations where version like '2999%'`
    expect(rows.map((r) => [r.version, r.name])).toEqual([['29990101000000', 'onda_migrate_probe']])
    expect(await sql`select to_regclass('public.onda_migrate_probe') as t`).toEqual([{ t: 'onda_migrate_probe' }])
  })

  it('rolls back the whole file when one statement fails (E12-REQ-10)', async () => {
    const dir = withExtras({ [BAD]: 'create table public.onda_migrate_probe (id int); select 1/0;' })
    expect(command(dir).status).toBe(1)
    expect(await sql`select to_regclass('public.onda_migrate_probe') as t`).toEqual([{ t: null }])
    expect(
      await sql`select 1 from supabase_migrations.schema_migrations where version = '29990101000001'`,
    ).toHaveLength(0)
  })

  it('refuses a database that records a version the image does not hold (E12-REQ-12)', async () => {
    await sql`insert into supabase_migrations.schema_migrations (version, name) values ('29980101000000', 'newer')`
    const before = await count()
    const run = command(realDir)
    expect(run.status).toBe(1)
    expect(run.stderr).toContain('29980101000000')
    expect(await count()).toBe(before)
  })

  it('makes a second run wait for the first (E12-REQ-14)', async () => {
    const holder = await sql.reserve()
    await holder`select pg_advisory_lock(7040231)`
    let done = false
    const run = migrate(sql, realDir).then(() => (done = true))
    await new Promise((r) => setTimeout(r, 1000))
    expect(done).toBe(false)
    await holder`select pg_advisory_unlock(7040231)`
    holder.release()
    await run
    expect(done).toBe(true)
  })
})

describe('version report (E12-REQ-15)', () => {
  const service = createClient(stack.url, stack.secretKey, { auth: { persistSession: false } })

  it('says match, then behind when the directory holds one file more, and nothing else', async () => {
    command(realDir)
    const report = await versionReport(service)
    expect(report.database).toBe('match')
    expect(Object.keys(report).sort()).toEqual(['database', 'version'])
    expect(report.version).toMatch(/^\d+\.\d+\.\d+/)
    expect((await versionReport(service, withExtras({ [OK]: 'select 1;' }))).database).toBe('behind')
  })

  it('lets only the service role read the version', async () => {
    const anon = createClient(stack.url, stack.publishableKey, { auth: { persistSession: false } })
    expect((await anon.rpc('latest_migration_version')).error).not.toBeNull()
    expect((await service.rpc('latest_migration_version')).error).toBeNull()
  })
})
