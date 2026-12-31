import postgres from 'postgres'
import { afterAll, describe, expect, it } from 'vitest'
import { localStack } from '@/tests/support/stack'

// Catalog checks for the rules every table shares (ADR-0010, ADR-0017, AGENTS.md architecture rules).
const sql = postgres(localStack().dbUrl, { max: 1 })
afterAll(() => sql.end())

const tables = [
  'members',
  'lessons',
  'lesson_activities',
  'quiz_questions',
  'quiz_question_keys',
  'lesson_sources',
  'files',
  'courses',
  'lectures',
  'lecture_lessons',
  'course_members',
  'question_attempts',
  'activity_progress',
  'course_treasures',
  'agent_conversations',
  'agent_messages',
  'agent_runs',
  'agent_run_steps',
  'signup_domains',
  'signup_requests',
  'lesson_passages',
  'lesson_flashcards',
  'lesson_captions',
  'lesson_readers',
  'review_items',
  'review_ratings',
  'companion_memories',
  'companion_journal_entries',
  'agent_pairings',
]

// Enabled and forced with no policy: no API role reads a step.
const noPolicy = ['agent_run_steps', 'signup_domains', 'signup_requests', 'agent_pairings']

describe('public schema', () => {
  it('holds exactly the twenty-nine tables, each with RLS enabled and forced', async () => {
    const rows = await sql`
      select c.relname, c.relrowsecurity, c.relforcerowsecurity
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' order by c.relname`
    expect(rows.map((r) => r.relname).sort()).toEqual([...tables].sort())
    for (const r of rows) expect([r.relname, r.relrowsecurity, r.relforcerowsecurity]).toEqual([r.relname, true, true])
  })

  it('gives anon no right on any table, column or function in public', async () => {
    const tableGrants =
      await sql`select table_name, privilege_type from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'PUBLIC')`
    const columnGrants =
      await sql`select table_name, column_name from information_schema.column_privileges where table_schema = 'public' and grantee in ('anon', 'PUBLIC')`
    const functionGrants =
      await sql`select routine_name from information_schema.role_routine_grants where routine_schema in ('public', 'private') and grantee in ('anon', 'PUBLIC')`
    expect([...tableGrants, ...columnGrants, ...functionGrants]).toEqual([])
  })

  it('gives members no write on server-only tables and no hard delete on soft-delete tables', async () => {
    const rows = await sql`
      select t.name, p.priv from unnest(${['question_attempts', 'activity_progress', 'course_treasures', 'files', 'members', 'lessons', 'courses', 'agent_conversations', 'agent_messages', 'agent_runs', 'agent_run_steps', 'lesson_passages', 'review_items', 'review_ratings']}::text[]) t(name)
      cross join unnest(array['INSERT', 'UPDATE', 'DELETE']) p(priv)
      where case when p.priv = 'DELETE' then has_table_privilege('authenticated', 'public.' || t.name, p.priv)
        else has_any_column_privilege('authenticated', 'public.' || t.name, p.priv) end`
    expect(rows.map((r) => `${r.name}.${r.priv}`).sort()).toEqual([
      'courses.INSERT',
      'courses.UPDATE',
      'lessons.INSERT',
      'lessons.UPDATE',
      'members.UPDATE',
    ])
  })

  it('has no policy for anon or for public', async () => {
    const rows =
      await sql`select tablename, policyname, roles from pg_policies where schemaname = 'public' and not (roles = '{authenticated}')`
    expect(rows).toEqual([])
  })

  it('keeps the access helpers in private: security definer, empty search_path, executable by authenticated only', async () => {
    const rows = await sql`
      select p.proname, p.prosecdef, p.proconfig, p.pronargs,
        has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
        has_function_privilege('anon', p.oid, 'execute') as anon
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' and p.proname in ('is_active_member', 'is_admin', 'lesson_states') order by p.proname`
    expect(rows.map((r) => ({ ...r }))).toEqual([
      {
        proname: 'is_active_member',
        prosecdef: true,
        proconfig: ['search_path=""'],
        pronargs: 0,
        authenticated: true,
        anon: false,
      },
      {
        proname: 'is_admin',
        prosecdef: true,
        proconfig: ['search_path=""'],
        pronargs: 0,
        authenticated: true,
        anon: false,
      },
      {
        proname: 'lesson_states',
        prosecdef: true,
        proconfig: ['search_path=""'],
        pronargs: 0,
        authenticated: true,
        anon: false,
      },
    ])
  })

  it('sets an empty search_path on every function in private', async () => {
    const rows = await sql`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' and (p.proconfig is null or not ('search_path=""' = any (p.proconfig)))`
    expect(rows).toEqual([])
  })

  it('does not expose the private schema through the API', async () => {
    const [row] = await sql`select has_schema_privilege('anon', 'private', 'usage') as anon`
    expect(row?.anon).toBe(false)
  })

  // A policy on the parts of a lesson looks up that one lesson. A list of every readable lesson costs a check for each.
  // A list of the member's own drafts is short and has an index.
  it('checks only the lesson of the row, never the list of all readable lessons', async () => {
    const rows =
      await sql`select policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '') as expr from pg_policies where schemaname = 'public'`
    const ownDrafts =
      /IN \( SELECT (\w+)\.id\s+FROM lessons \1\s+WHERE \(\(\1\.status = 'draft'::text\) AND \(NOT \1\.is_deleted\) AND \(\1\.created_by = \( SELECT auth\.uid\(\) AS uid\)\)\)\)/g
    const listing = rows.filter((r) => /IN \( SELECT [^)]*FROM lessons/.test((r.expr as string).replace(ownDrafts, '')))
    expect(listing.map((r) => r.policyname)).toEqual([])
  })

  it('makes every policy call the active check through select, and no helper takes an argument', async () => {
    const rows =
      await sql`select tablename, policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '') as expr from pg_policies where schemaname = 'public'`
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) {
      const expr = r.expr as string
      expect({
        policy: r.policyname,
        active: expr.includes('( SELECT private.is_active_member() AS is_active_member)'),
      }).toEqual({ policy: r.policyname, active: true })
      // Every helper call is the whole select list of a sub-select. The gate helpers each take one id of the row (ADR-0040).
      const calls = expr.match(/private\.\w+\([^)]*\)/g) ?? []
      for (const call of calls)
        expect(call).toMatch(
          /^private\.((is_active_member|is_admin|lesson_states)\(\)|(can_read_course|lesson_is_open|owns_course|manages_course|is_invited_to|member_is_active)\([\w.]+\))$/,
        )
      // lesson_states() is a set to filter by, read in a FROM clause.
      const bare = expr
        .replace(/\( SELECT private\.(is_active_member|is_admin)\(\) AS (is_active_member|is_admin)\)/g, '')
        .replace(
          /\( SELECT private\.(can_read_course|lesson_is_open|owns_course|manages_course|is_invited_to|member_is_active)\([\w.]+\) AS \w+\)/g,
          '',
        )
        .replace(/FROM private\.lesson_states\(\) s\(/g, '')
      expect({ policy: r.policyname, bare: bare.includes('private.') }).toEqual({ policy: r.policyname, bare: false })
    }
  })

  it('gives every table at least one policy, except the table that no API role reads', async () => {
    const rows = await sql`select distinct tablename from pg_policies where schemaname = 'public'`
    expect(rows.map((r) => r.tablename).sort()).toEqual(tables.filter((t) => !noPolicy.includes(t)).sort())
  })

  it('keeps a bounded machine name on a pairing and has one signature that starts it', async () => {
    const [column] = await sql`
      select data_type, is_nullable from information_schema.columns
      where table_schema = 'public' and table_name = 'agent_pairings' and column_name = 'device'`
    expect({ ...column }).toEqual({ data_type: 'text', is_nullable: 'YES' })
    const [check] = await sql`
      select pg_get_constraintdef(oid) as definition from pg_constraint where conname = 'agent_pairings_device_check'`
    expect(check?.definition).toContain('char_length(device)')
    const functions = await sql`
      select pg_get_function_identity_arguments(oid) as args,
        has_function_privilege('authenticated', oid, 'execute') as authenticated,
        has_function_privilege('service_role', oid, 'execute') as service
      from pg_proc where proname = 'start_agent_pairing'`
    expect(functions.map((r) => ({ ...r }))).toEqual([
      {
        args: 'p_code text, p_secret_hash text, p_address_hash text, p_device text',
        authenticated: false,
        service: true,
      },
    ])
  })

  it('runs the start and the stop of an agent run with owner rights, an empty search_path and no anon access', async () => {
    const rows = await sql`
      select p.proname, p.prosecdef, p.proconfig,
        has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
        has_function_privilege('anon', p.oid, 'execute') as anon,
        has_function_privilege('service_role', p.oid, 'execute') as service
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname in ('start_agent_run', 'request_agent_run_stop') order by p.proname`
    expect(rows.map((r) => ({ ...r }))).toEqual([
      {
        proname: 'request_agent_run_stop',
        prosecdef: true,
        proconfig: ['search_path=""'],
        authenticated: true,
        anon: false,
        service: false,
      },
      {
        proname: 'start_agent_run',
        prosecdef: true,
        proconfig: ['search_path=""'],
        authenticated: true,
        anon: false,
        service: false,
      },
    ])
  })

  it("runs the lesson search with the caller's rights, an empty search_path and no anon access, and keeps both extensions in extensions", async () => {
    const [search] = await sql`
      select p.prosecdef, p.proconfig, has_function_privilege('authenticated', p.oid, 'execute') as authenticated, has_function_privilege('anon', p.oid, 'execute') as anon
      from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'search_lesson_passages'`
    expect({ ...search }).toEqual({ prosecdef: false, proconfig: ['search_path=""'], authenticated: true, anon: false })
    const extensions =
      await sql`select extname, extnamespace::regnamespace::text as schema from pg_extension where extname in ('vector', 'unaccent') order by extname`
    expect(extensions.map((r) => ({ ...r }))).toEqual([
      { extname: 'unaccent', schema: 'extensions' },
      { extname: 'vector', schema: 'extensions' },
    ])
  })
})

describe('storage', () => {
  it('creates the three private buckets, and limits the size and type of slide images and videos', async () => {
    const rows =
      await sql`select id, public, file_size_limit, allowed_mime_types from storage.buckets where id in ('lesson-videos', 'lesson-sources', 'slide-images') order by id`
    expect(rows.map((r) => ({ ...r }))).toEqual([
      { id: 'lesson-sources', public: false, file_size_limit: null, allowed_mime_types: null },
      { id: 'lesson-videos', public: false, file_size_limit: '524288000', allowed_mime_types: ['video/mp4'] },
      {
        id: 'slide-images',
        public: false,
        file_size_limit: '5242880',
        allowed_mime_types: ['image/png', 'image/jpeg', 'image/webp'],
      },
    ])
  })

  it('adds no storage policy', async () => {
    const rows = await sql`select policyname from pg_policies where schemaname = 'storage'`
    expect(rows).toEqual([])
  })
})
