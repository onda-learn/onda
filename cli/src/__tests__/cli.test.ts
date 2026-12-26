import { spawn } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const entry = fileURLToPath(new URL('../main.ts', import.meta.url))

type Described = { name: string; arguments: unknown; options: unknown; operation?: unknown; run?: unknown }
type Out = { error: string; message: string; next: string }
type Seen = { method: string; path: string; token?: string; body: unknown; agent?: string }
type Reply = { status?: number; body?: unknown; headers?: Record<string, string> }
type Route = (seen: Seen) => Reply

type Stub = { server: Server; url: string; seen: Seen[]; routes: Record<string, Route> }

const data = (value: unknown): Reply => ({ body: { success: true, data: value } })
const refusal = (error: string, status = 400): Reply => ({ status, body: { success: false, error } })
const session = (name: string, lifetime = 3_600_000) => ({
  accessToken: `access-${name}`,
  refreshToken: `refresh-${name}`,
  expiresAt: new Date(Date.now() + lifetime).toISOString(),
  endsAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
})
const member = { id: 'm1', name: 'Lan', role: 'member' }

const stubs: Stub[] = []

async function stub(routes: Record<string, Route> = {}): Promise<Stub> {
  const seen: Seen[] = []
  const all: Record<string, Route> = {
    'GET /api/health': () => ({ body: { version: '0.13.0', database: 'current' } }),
    ...routes,
  }
  const server = createServer(async (request: IncomingMessage, response: ServerResponse) => {
    let text = ''
    for await (const chunk of request) text += chunk
    const one: Seen = {
      method: request.method!,
      path: request.url!,
      token: request.headers.authorization,
      agent: request.headers['user-agent'],
      body: text ? JSON.parse(text) : undefined,
    }
    seen.push(one)
    const reply = all[`${one.method} ${one.path}`]?.(one) ?? refusal('not_found', 404)
    response.writeHead(reply.status ?? 200, { 'content-type': 'application/json', ...reply.headers })
    response.end(typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body))
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const made = { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen, routes: all }
  stubs.push(made)
  return made
}

let home: string
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'onda-cli-'))
})
afterEach(() => {
  for (const { server } of stubs.splice(0)) server.close()
  rmSync(home, { recursive: true, force: true })
})

const sessions = () => JSON.parse(readFileSync(join(home, 'sessions.json'), 'utf8'))
const seed = (entries: Record<string, unknown>) => writeFileSync(join(home, 'sessions.json'), JSON.stringify(entries))

function onda(...args: string[]) {
  return new Promise<{ code: number; out: Out; stdout: string; stderr: string }>((done) => {
    const child = spawn(process.execPath, [entry, ...args], { env: { ...process.env, ONDA_HOME: home } })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => (stdout += chunk))
    child.stderr.on('data', (chunk) => (stderr += chunk))
    child.on('close', (code) => done({ code: code!, out: JSON.parse(stdout || 'null'), stdout, stderr }))
  })
}

const pairing = (): Route => () =>
  data({
    code: 'BCFG-HJKL',
    secret: 'top-secret',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    path: '/pair',
    pollSeconds: 0.05,
  })

describe('commands', () => {
  it('lists every command as data', async () => {
    const { code, out } = await onda('commands')
    const list = out as unknown as Described[]
    expect(code).toBe(0)
    expect(list.map((c) => c.name)).toEqual([
      'commands',
      'connect start',
      'connect finish',
      'session show',
      'session end',
      'skill install',
    ])
    for (const command of list) {
      expect(command).toMatchObject({ summary: expect.any(String), since: '0.13.0' })
      expect(command.arguments).toBeInstanceOf(Array)
      expect(command.options).toBeInstanceOf(Array)
      expect(command.run).toBeUndefined()
    }
    expect(list.find((c) => c.name === 'session show')!.operation).toEqual({ method: 'GET', path: '/session' })
  })

  it('narrows to a noun', async () => {
    const { out } = await onda('commands', 'session')
    const list = out as unknown as Described[]
    expect(list.map((c) => c.name)).toEqual(['session show', 'session end'])
  })

  it.each([[[]], [['lesson', 'make']], [['session', 'show', '--nope']], [['connect', 'start']]])(
    'refuses wrong usage %j',
    async (args) => {
      const { code, out, stderr } = await onda(...args)
      expect(code).toBe(1)
      expect(out).toMatchObject({ error: 'usage', message: expect.any(String) })
      expect(stderr).not.toBe('')
    },
  )
})

describe('address', () => {
  it.each([
    'http://onda.example.com',
    'ftp://localhost',
    'https://user:pass@onda.example.com',
    'https://onda.example.com/app',
    'https://onda.example.com/?a=1',
    'onda.example.com',
  ])('refuses %s', async (address) => {
    const { code, out } = await onda('connect', 'start', address)
    expect(code).toBe(1)
    expect(out.error).toBe('invalid')
  })

  it('exits 4 when nothing answers', async () => {
    const { code, out } = await onda('connect', 'start', 'http://127.0.0.1:1')
    expect(code).toBe(4)
    expect(out.error).toBe('unreachable')
  })

  it.each([
    ['a page that is not Onda', { body: '<html>' }],
    ['a server error', { status: 502, body: { success: false, error: 'unavailable' } }],
  ])('exits 4 on %s', async (_, reply) => {
    const one = await stub({ 'POST /api/v1/pairings': () => reply })
    expect((await onda('connect', 'start', one.url)).code).toBe(4)
  })

  it('stops at a redirect and sends nothing to the new address', async () => {
    const other = await stub()
    const one = await stub({
      'POST /api/v1/pairings': () => ({ status: 307, headers: { location: `${other.url}/api/v1/pairings` } }),
    })
    const { code } = await onda('connect', 'start', one.url)
    expect(code).toBe(4)
    expect(other.seen).toEqual([])
  })
})

describe('old installation', () => {
  it('exits 3 and names the needed version', async () => {
    const one = await stub({ 'GET /api/health': () => ({ body: { version: '0.12.0' } }) })
    const { code, out } = await onda('connect', 'start', one.url)
    expect(code).toBe(3)
    expect(out.message).toContain('0.13.0')
    expect(one.seen.map((s) => s.path)).toEqual(['/api/health'])
  })
})

describe('connect', () => {
  it('shows why a pairing was not started', async () => {
    const issues = [{ field: 'installation', message: 'Too many pairings. Try again in an hour.' }]
    const one = await stub({
      'POST /api/v1/pairings': () => ({ status: 429, body: { success: false, error: 'daily_limit', issues } }),
    })
    const { code, out } = await onda('connect', 'start', one.url)
    expect(code).toBe(1)
    expect(out).toMatchObject({ error: 'daily_limit', issues })
  })

  it('starts, stores the secret, and prints the code', async () => {
    const one = await stub({ 'POST /api/v1/pairings': pairing() })
    const { code, out, stdout, stderr } = await onda('connect', 'start', `${one.url}/`)
    expect(code).toBe(0)
    expect(out).toMatchObject({ code: 'BCFG-HJKL', page: `${one.url}/pair`, expiresAt: expect.any(String) })
    expect(out.next).toBe(`onda connect finish --at ${one.url}`)
    expect(stdout + stderr).not.toContain('top-secret')
    expect(sessions()[one.url].pending.secret).toBe('top-secret')
    expect(one.seen[1]).toMatchObject({ body: {}, agent: 'onda-cli/0.13.0', token: undefined })
  })

  it('keeps one owner-only file', async () => {
    chmodSync(home, 0o755)
    const one = await stub({ 'POST /api/v1/pairings': pairing() })
    await onda('connect', 'start', one.url)
    if (process.platform !== 'win32') {
      expect(statSync(home).mode & 0o777).toBe(0o700)
      expect(statSync(join(home, 'sessions.json')).mode & 0o777).toBe(0o600)
    }
  })

  it('polls until connected', async () => {
    let asked = 0
    const one = await stub({
      'POST /api/v1/pairings': pairing(),
      'POST /api/v1/pairings/collect': () =>
        ++asked < 3 ? data({ status: 'waiting' }) : data({ status: 'connected', session: session('a') }),
      'GET /api/v1/session': () => data({ member, version: '0.13.0' }),
    })
    await onda('connect', 'start', one.url)
    const { code, out, stdout, stderr } = await onda('connect', 'finish')
    expect(code).toBe(0)
    expect(out).toEqual({ status: 'connected', member, version: '0.13.0', address: one.url })
    expect(stdout + stderr).not.toMatch(/access-a|refresh-a|top-secret/)
    expect(sessions()[one.url].session.accessToken).toBe('access-a')
    expect(sessions()[one.url].pending).toBeUndefined()
    expect(one.seen.find((s) => s.path.endsWith('collect'))!.body).toEqual({ secret: 'top-secret' })
    expect(one.seen.at(-1)!.token).toBe('Bearer access-a')
  })

  it('reports waiting when the wait ends', async () => {
    const one = await stub({
      'POST /api/v1/pairings': pairing(),
      'POST /api/v1/pairings/collect': () => data({ status: 'waiting' }),
    })
    await onda('connect', 'start', one.url)
    const { code, out } = await onda('connect', 'finish', '--wait', '0')
    expect(code).toBe(0)
    expect(out).toMatchObject({ status: 'waiting', address: one.url, next: `onda connect finish --at ${one.url}` })
    expect(sessions()[one.url].pending).toBeDefined()
  })

  it.each([
    ['declined', data({ status: 'declined' })],
    ['expired or used', refusal('not_found', 404)],
  ])('exits 1 when %s and forgets the secret', async (_, reply) => {
    const one = await stub({ 'POST /api/v1/pairings': pairing(), 'POST /api/v1/pairings/collect': () => reply })
    await onda('connect', 'start', one.url)
    const { code, out } = await onda('connect', 'finish')
    expect(code).toBe(1)
    expect(out.next).toContain('connect start')
    expect(sessions()[one.url]).toBeUndefined()
  })

  it('refuses a code that expired here without asking', async () => {
    const one = await stub()
    seed({ [one.url]: { pending: { secret: 's', expiresAt: new Date(0).toISOString(), pollSeconds: 3 } } })
    const { code, out } = await onda('connect', 'finish')
    expect(code).toBe(1)
    expect(out.next).toContain('connect start')
    expect(one.seen).toEqual([])
  })

  it('refuses finish without a start', async () => {
    expect((await onda('connect', 'finish')).code).toBe(1)
  })
})

describe('session', () => {
  it('exits 2 without a sign-in', async () => {
    const { code, out } = await onda('session', 'show')
    expect(code).toBe(2)
    expect(out.next).toContain('connect start')
  })

  it('shows the member of the only stored installation', async () => {
    const one = await stub({ 'GET /api/v1/session': () => data({ member, version: '0.13.0' }) })
    seed({ [one.url]: { session: session('a') } })
    const { code, out } = await onda('session', 'show')
    expect(code).toBe(0)
    expect(out).toEqual({ member, version: '0.13.0' })
  })

  it('needs --at when there are two', async () => {
    const one = await stub({ 'GET /api/v1/session': () => data({ member, version: '0.13.0' }) })
    seed({ [one.url]: { session: session('a') }, 'https://other.example.com': { session: session('b') } })
    expect((await onda('session', 'show')).code).toBe(1)
    expect((await onda('session', 'show', '--at', one.url)).code).toBe(0)
  })

  it('renews once when two commands run together', async () => {
    const one = await stub({
      'POST /api/v1/session/renew': () => data({ session: session('new') }),
      'GET /api/v1/session': (s) =>
        s.token === 'Bearer access-new' ? data({ member, version: '0.13.0' }) : refusal('unauthenticated', 401),
    })
    seed({ [one.url]: { session: session('old', 30_000) } })
    const both = await Promise.all([onda('session', 'show'), onda('session', 'show')])
    expect(both.map((r) => r.code)).toEqual([0, 0])
    expect(one.seen.filter((s) => s.path === '/api/v1/session/renew')).toHaveLength(1)
    expect(sessions()[one.url].session.refreshToken).toBe('refresh-new')
  })

  it('renews once after an unauthenticated answer', async () => {
    const one = await stub({
      'POST /api/v1/session/renew': () => data({ session: session('new') }),
      'GET /api/v1/session': (s) =>
        s.token === 'Bearer access-new' ? data({ member, version: '0.13.0' }) : refusal('unauthenticated', 401),
    })
    seed({ [one.url]: { session: session('old') } })
    expect((await onda('session', 'show')).code).toBe(0)
    expect(one.seen.find((s) => s.path.endsWith('renew'))!.body).toEqual({ refreshToken: 'refresh-old' })
  })

  it('forgets a sign-in whose renewal is refused', async () => {
    const one = await stub({ 'POST /api/v1/session/renew': () => refusal('unauthenticated', 401) })
    seed({ [one.url]: { session: session('old', 0) } })
    const { code, stdout, stderr } = await onda('session', 'show')
    expect(code).toBe(2)
    expect(sessions()).toEqual({})
    expect(stdout + stderr).not.toContain('old')
  })

  const waiting = { secret: 's', expiresAt: new Date(Date.now() + 600_000).toISOString(), pollSeconds: 3 }

  it('keeps a waiting pairing when a renewal is refused', async () => {
    const one = await stub({ 'POST /api/v1/session/renew': () => refusal('unauthenticated', 401) })
    seed({ [one.url]: { session: session('old', 0), pending: waiting } })
    expect((await onda('session', 'show')).code).toBe(2)
    expect(sessions()).toEqual({ [one.url]: { pending: waiting } })
  })

  it('keeps a waiting pairing on sign-out', async () => {
    const one = await stub({ 'POST /api/v1/session/end': () => data({}) })
    seed({ [one.url]: { session: session('a'), pending: waiting } })
    expect((await onda('session', 'end')).code).toBe(0)
    expect(sessions()).toEqual({ [one.url]: { pending: waiting } })
  })

  it('keeps the sign-in when renewal cannot be reached', async () => {
    const one = await stub({ 'POST /api/v1/session/renew': () => refusal('unavailable', 503) })
    seed({ [one.url]: { session: session('old', 0) } })
    expect((await onda('session', 'show')).code).toBe(4)
    expect(sessions()[one.url]).toBeDefined()
  })

  it('takes over a lock left behind', async () => {
    const one = await stub({ 'GET /api/v1/session': () => data({ member, version: '0.13.0' }) })
    seed({ [one.url]: { session: session('old', 0) } })
    one.routes['POST /api/v1/session/renew'] = () => data({ session: session('new') })
    const lock = join(home, 'sessions.lock')
    writeFileSync(lock, '')
    utimesSync(lock, new Date(0), new Date(0))
    expect((await onda('session', 'show')).code).toBe(0)
  })

  it('prints a refusal with its issues', async () => {
    const issues = [{ field: 'x', message: 'unknown' }]
    const one = await stub({
      'GET /api/v1/session': () => ({ status: 400, body: { success: false, error: 'invalid', issues } }),
    })
    seed({ [one.url]: { session: session('a') } })
    const { code, out } = await onda('session', 'show')
    expect(code).toBe(1)
    expect(out).toMatchObject({ error: 'invalid', issues, message: expect.any(String) })
  })

  it('signs out and keeps the other installation', async () => {
    const one = await stub({ 'POST /api/v1/session/end': () => data({}) })
    seed({ [one.url]: { session: session('a') }, 'https://other.example.com': { session: session('b') } })
    const { code, out } = await onda('session', 'end', '--at', one.url)
    expect(code).toBe(0)
    expect(out).toEqual({ status: 'signed_out', address: one.url })
    expect(Object.keys(sessions())).toEqual(['https://other.example.com'])
    expect(one.seen.at(-1)).toMatchObject({ token: 'Bearer access-a', body: {} })
  })

  it('forgets the sign-in even when the installation cannot be told', async () => {
    seed({ 'http://127.0.0.1:1': { session: session('a') } })
    const { code, out } = await onda('session', 'end')
    expect(code).toBe(4)
    expect(out.message).toMatch(/removed/i)
    expect(sessions()).toEqual({})
  })
})
