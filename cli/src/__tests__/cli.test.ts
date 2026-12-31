import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  truncateSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'
import { hostname, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { deviceName } from '../device.ts'
import { version } from '../version.ts'

const digest = (secret: string) => createHash('sha256').update(secret).digest('hex')

const entry = fileURLToPath(new URL('../main.ts', import.meta.url))

type Described = {
  name: string
  arguments: unknown
  options: { name: string }[]
  input?: unknown
  operation?: unknown
  run?: unknown
}
type Out = { error: string; message: string; next: string }
type Seen = {
  method: string
  path: string
  token?: string
  body: unknown
  agent?: string
  headers: IncomingHttpHeaders
  raw: Buffer
}
type Reply = { status?: number; body?: unknown; headers?: Record<string, string>; drop?: boolean }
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
    const chunks: Buffer[] = []
    for await (const chunk of request) chunks.push(chunk)
    const raw = Buffer.concat(chunks)
    const text = request.headers['content-type']?.includes('json') ? raw.toString('utf8') : ''
    const one: Seen = {
      method: request.method!,
      path: request.url!,
      token: request.headers.authorization,
      agent: request.headers['user-agent'],
      body: text ? JSON.parse(text) : undefined,
      headers: request.headers,
      raw,
    }
    seen.push(one)
    const reply = all[`${one.method} ${one.path}`]?.(one) ?? refusal('not_found', 404)
    if (reply.drop) return void request.socket.destroy()
    response.writeHead(reply.status ?? 200, { 'content-type': 'application/json', ...reply.headers })
    response.end(typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body))
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const made = { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen, routes: all }
  stubs.push(made)
  return made
}

let home: string
let running: ChildProcess
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'onda-cli-'))
})
afterEach(() => {
  for (const { server } of stubs.splice(0)) server.close()
  rmSync(home, { recursive: true, force: true })
})

const sessions = () => JSON.parse(readFileSync(join(home, 'sessions.json'), 'utf8'))
const seed = (entries: Record<string, unknown>) => writeFileSync(join(home, 'sessions.json'), JSON.stringify(entries))

const onda = (...args: string[]) => ondaWith({}, ...args)

function ondaWith(env: Record<string, string>, ...args: string[]) {
  return new Promise<{ code: number; out: Out; stdout: string; stderr: string }>((done) => {
    const child = (running = spawn(process.execPath, [entry, ...args], {
      env: { ...process.env, ONDA_HOME: home, ONDA_NO_BROWSER: '1', ...env },
    }))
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
      'session list',
      'session show',
      'session end',
      'skill install',
      'lesson create',
      'lesson list',
      'lesson show',
      'lesson save',
      'lesson share',
      'lesson update',
      'lesson delete',
      'lesson remove',
      'lesson copy',
      'lesson reviews',
      'lesson approve',
      'lesson decline',
      'lesson placeable',
      'course list',
      'course show',
      'course create',
      'course save',
      'course arrange',
      'course publish',
      'course unpublish',
      'course delete',
      'course find-member',
      'course members',
      'course add-member',
      'course remove-member',
      'course ask-opening',
      'course openings',
      'course approve',
      'course decline',
      'course feature',
      'course unfeature',
      'course disable',
      'course enable',
      'file send',
    ])
    for (const command of list) {
      const newer: Record<string, string> = {
        'lesson update': '0.17.0',
        'lesson remove': '0.21.0',
        'lesson copy': '0.21.0',
        'lesson reviews': '0.21.0',
        'lesson approve': '0.21.0',
        'lesson decline': '0.21.0',
      }
      const since = newer[command.name] ?? '0.13.0'
      expect(command).toMatchObject({ summary: expect.any(String), since })
      expect(command.arguments).toBeInstanceOf(Array)
      expect(command.options).toBeInstanceOf(Array)
      expect(command.run).toBeUndefined()
      expect(command.options.some((o) => o.name === 'input')).toBe(command.input !== undefined)
    }
    expect(list.find((c) => c.name === 'session show')!.operation).toEqual({ method: 'GET', path: '/session' })
  })

  it('narrows to a noun', async () => {
    const { out } = await onda('commands', 'session')
    const list = out as unknown as Described[]
    expect(list.map((c) => c.name)).toEqual(['session list', 'session show', 'session end'])
  })

  it.each([
    [[]],
    [['lesson', 'make']],
    [['lesson', 'show']],
    [['lesson', 'save', 'a']],
    [['lesson', 'show', 'a', '--search', 'b']],
    [['lesson', 'show', 'a', '--cursor', 'b']],
    [['session', 'show', '--nope']],
    [['connect', 'start']],
  ])('refuses wrong usage %j', async (args) => {
    const { code, out, stderr } = await onda(...args)
    expect(code).toBe(1)
    expect(out).toMatchObject({ error: 'usage', message: expect.any(String) })
    expect(stderr).not.toBe('')
  })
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
    expect(one.seen.filter((s) => s.method === 'POST')).toHaveLength(1)
  })

  const bodies = (one: Stub) => one.seen.filter((s) => s.method === 'POST').map((s) => s.body)

  it('starts again without the device when the installation refuses it', async () => {
    const one = await stub({
      'POST /api/v1/pairings': (seen) =>
        Object.keys(seen.body as object).length ? refusal('invalid') : pairing()(seen),
    })
    const { code, out } = await onda('connect', 'start', one.url)
    expect(code).toBe(0)
    expect(out).toMatchObject({ code: 'BCFG-HJKL' })
    expect(bodies(one)).toEqual([{ device: expect.any(String) }, {}])
  })

  it('repeats a refused start only once', async () => {
    const one = await stub({ 'POST /api/v1/pairings': () => refusal('invalid') })
    const { code, out } = await onda('connect', 'start', one.url)
    expect(code).toBe(1)
    expect(out.error).toBe('invalid')
    expect(bodies(one)).toHaveLength(2)
  })

  it('starts, stores the secret, and prints the code', async () => {
    const one = await stub({ 'POST /api/v1/pairings': pairing() })
    const { code, out, stdout, stderr } = await onda('connect', 'start', `${one.url}/`)
    expect(code).toBe(0)
    expect(out).toMatchObject({ code: 'BCFG-HJKL', page: `${one.url}/pair`, expiresAt: expect.any(String) })
    expect(out.next).toBe(`onda connect finish --at ${one.url}`)
    expect(stdout + stderr).not.toContain('top-secret')
    expect(sessions()[one.url].pending.secret).toBe('top-secret')
    const device = deviceName(hostname(), process.platform)
    expect(stdout + stderr).not.toContain(device)
    expect(one.seen[1]).toMatchObject({ body: { device }, agent: `onda-cli/${version}`, token: undefined })
  })

  // A stand-in opener on PATH keeps these tests away from a real browser.
  it.skipIf(process.platform === 'win32')('opens the page without the code', async () => {
    const opened = join(home, 'opened')
    const opener = join(home, process.platform === 'darwin' ? 'open' : 'xdg-open')
    writeFileSync(opener, `#!/bin/sh\necho "$@" > '${opened}'\n`, { mode: 0o755 })
    const one = await stub({ 'POST /api/v1/pairings': pairing() })
    const { code, stderr } = await ondaWith({ ONDA_NO_BROWSER: '', PATH: home }, 'connect', 'start', one.url)
    expect(code).toBe(0)
    expect(stderr).toContain(`Opening ${one.url}/pair in your browser. If nothing opens, copy that address.`)
    expect(stderr).toContain('BCFG-HJKL')
    await expect.poll(() => existsSync(opened) && readFileSync(opened, 'utf8')).toBe(`${one.url}/pair\n`)
  })

  it.skipIf(process.platform === 'win32')('starts when there is no opener', async () => {
    const one = await stub({ 'POST /api/v1/pairings': pairing() })
    const { code, out, stderr } = await ondaWith({ ONDA_NO_BROWSER: '', PATH: home }, 'connect', 'start', one.url)
    expect(code).toBe(0)
    expect(out).toMatchObject({ code: 'BCFG-HJKL', page: `${one.url}/pair` })
    expect(stderr).toContain(`Open ${one.url}/pair, sign in and enter BCFG-HJKL.`)
  })

  it.each(['//evil.example.com/pair', 'file:///etc/hosts'])('refuses the foreign page %s', async (path) => {
    const one = await stub({
      'POST /api/v1/pairings': () => data({ code: 'BCFG-HJKL', secret: 'top-secret', path, pollSeconds: 1 }),
    })
    const { code, out } = await onda('connect', 'start', one.url)
    expect(code).toBe(4)
    expect(out.message).toBe(`${one.url} did not answer as a working Onda installation.`)
    expect(existsSync(join(home, 'sessions.json'))).toBe(false)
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

describe('connect start --wait', () => {
  const connected = () => data({ status: 'connected', session: session('a') })
  const start = (collect: Route) =>
    stub({
      'POST /api/v1/pairings': pairing(),
      'POST /api/v1/pairings/collect': collect,
      'GET /api/v1/session': () => data({ member, version: '0.13.0' }),
    })
  const note = (one: Stub) =>
    `Waiting for you to confirm. If you stop this with Ctrl+C, run onda connect finish --at ${one.url} afterwards.`

  it('waits, then connects', async () => {
    let asked = 0
    const one = await start(() => (++asked < 3 ? data({ status: 'waiting' }) : connected()))
    const { code, out, stdout, stderr } = await onda('connect', 'start', one.url, '--wait', '30')
    expect(code).toBe(0)
    expect(out).toEqual({ status: 'connected', member, version: '0.13.0', address: one.url })
    expect(stderr).toContain('BCFG-HJKL')
    expect(stderr).toContain(`${one.url}/pair`)
    expect(stderr).toContain(note(one))
    expect(stdout + stderr).not.toMatch(/access-a|refresh-a|top-secret/)
    expect(sessions()[one.url].session.accessToken).toBe('access-a')
    expect(sessions()[one.url].pending).toBeUndefined()
  })

  it('waits by default in a terminal', async () => {
    const one = await start(connected)
    const terminal = { NODE_OPTIONS: '--import=data:text/javascript,process.stdout.isTTY=true' }
    const { out, stderr } = await ondaWith(terminal, 'connect', 'start', one.url)
    expect(out).toMatchObject({ status: 'connected' })
    expect(stderr).toContain(note(one))
  })

  it('does not wait by default elsewhere', async () => {
    const one = await start(connected)
    const { out, stderr } = await onda('connect', 'start', one.url)
    expect(out).toMatchObject({ code: 'BCFG-HJKL' })
    expect(stderr).not.toContain('Waiting for you')
    expect(one.seen.some((s) => s.path.endsWith('collect'))).toBe(false)
  })

  it('keeps polling after a dropped poll', async () => {
    let asked = 0
    const one = await start(() => (++asked < 2 ? { drop: true } : connected()))
    const { code, out } = await onda('connect', 'start', one.url, '--wait', '30')
    expect(code).toBe(0)
    expect(out).toMatchObject({ status: 'connected' })
  })

  it.each(['0', '0.2'])('exits 4 when the last poll was unreachable after --wait %s', async (wait) => {
    const one = await start(() => ({ drop: true }))
    await onda('connect', 'start', one.url)
    const { code, out } = await onda('connect', 'finish', '--wait', wait)
    expect(code).toBe(4)
    expect(out).toMatchObject({ error: 'unreachable', next: `onda connect finish --at ${one.url}` })
    expect(sessions()[one.url].pending.secret).toBe('top-secret')
  })

  // Another command of this machine stored the session: the code is spent, the member is signed in.
  const collectedElsewhere = (reply: Reply, lifetime: number) =>
    start(() => {
      seed({ [Object.keys(sessions())[0]!]: { session: session('b'), collectedWith: digest('top-secret') } })
      return reply
    }).then((one) => {
      one.routes['POST /api/v1/pairings'] = () =>
        data({
          code: 'BCFG-HJKL',
          secret: 'top-secret',
          expiresAt: new Date(Date.now() + lifetime).toISOString(),
          path: '/pair',
          pollSeconds: 0.05,
        })
      return one
    })

  it.each([
    ['the installation no longer knows the code', refusal('not_found', 404), 600_000],
    ['the code expires here', data({ status: 'waiting' }), 300],
  ])('says connected when another process collected and %s', async (_, reply, lifetime) => {
    const one = await collectedElsewhere(reply, lifetime)
    const { code, out } = await onda('connect', 'start', one.url, '--wait', '30')
    expect(code).toBe(0)
    expect(out).toEqual({ status: 'connected', member, version: '0.13.0', address: one.url })
    expect(sessions()[one.url].session.accessToken).toBe('access-b')
  })

  it('does not take an older sign-in for this one when another code replaced it', async () => {
    const one = await start(() => {
      seed({
        [Object.keys(sessions())[0]!]: {
          session: session('b'),
          collectedWith: digest('older-secret'),
          pending: {
            secret: 'newer-secret',
            expiresAt: new Date(Date.now() + 600_000).toISOString(),
            pollSeconds: 0.05,
          },
        },
      })
      return refusal('not_found', 404)
    })
    const { code, out } = await onda('connect', 'start', one.url, '--wait', '30')
    expect(code).toBe(1)
    expect(out.error).toBe('not_found')
    expect(sessions()[one.url]).toMatchObject({
      session: { accessToken: 'access-b' },
      pending: { secret: 'newer-secret' },
    })
  })

  it('exits 1 when declined', async () => {
    const one = await start(() => data({ status: 'declined' }))
    const { code, out } = await onda('connect', 'start', one.url, '--wait', '30')
    expect(code).toBe(1)
    expect(out).toMatchObject({ status: 'declined', address: one.url })
    expect(sessions()[one.url]).toBeUndefined()
  })

  it('says waiting when the wait ends', async () => {
    const one = await start(() => data({ status: 'waiting' }))
    const { code, out } = await onda('connect', 'start', one.url, '--wait', '0.2')
    expect(code).toBe(0)
    expect(out).toMatchObject({ status: 'waiting', next: `onda connect finish --at ${one.url}` })
  })

  it('says when the code expired while waiting', async () => {
    const one = await start(() => data({ status: 'waiting' }))
    one.routes['POST /api/v1/pairings'] = () =>
      data({
        code: 'BCFG-HJKL',
        secret: 'top-secret',
        expiresAt: new Date(Date.now() + 300).toISOString(),
        path: '/pair',
        pollSeconds: 0.05,
      })
    const { code, out } = await onda('connect', 'start', one.url, '--wait', '30')
    expect(code).toBe(1)
    expect(out).toMatchObject({ error: 'not_found', next: 'onda connect start <address>' })
    expect(sessions()[one.url]).toBeUndefined()
  })

  it.skipIf(process.platform === 'win32')('keeps the pairing on Ctrl+C', async () => {
    const one = await start(() => data({ status: 'waiting' }))
    const done = onda('connect', 'start', one.url, '--wait', '30')
    await expect.poll(() => one.seen.some((s) => s.path.endsWith('collect'))).toBe(true)
    running.kill('SIGINT')
    await done
    expect(sessions()[one.url].pending.secret).toBe('top-secret')
  })

  it.each(['601', '-1', 'soon'])('refuses --wait %s', async (wait) => {
    const one = await stub()
    const { code, out } = await onda('connect', 'start', one.url, `--wait=${wait}`)
    expect(code).toBe(1)
    expect(out.error).toBe('usage')
    expect(one.seen).toEqual([])
  })

  // The stand-in opener is all there is on PATH, so no real app can start.
  const appCalls = async (bundle: string, ...finish: string[]) => {
    const opened = join(home, 'opened')
    writeFileSync(join(home, 'open'), `#!/bin/sh\necho "$@" >> '${opened}'\n`, { mode: 0o755 })
    const one = await start(connected)
    const env = { ONDA_NO_BROWSER: '', PATH: home, __CFBundleIdentifier: bundle }
    if (finish.length) await onda('connect', 'start', one.url)
    const result = await ondaWith(env, 'connect', ...(finish.length ? finish : ['start', one.url, '--wait', '30']))
    expect(result.out).toMatchObject({ status: 'connected' })
    return { one, calls: () => (existsSync(opened) ? readFileSync(opened, 'utf8') : '') }
  }

  it.skipIf(process.platform !== 'darwin')('brings the app to the front after start', async () => {
    const { one, calls } = await appCalls('com.example.Terminal-1')
    await expect.poll(calls).toContain('-b com.example.Terminal-1\n')
    expect(calls()).toContain(`${one.url}/pair\n`)
  })

  it.skipIf(process.platform !== 'darwin')('brings the app to the front after finish', async () => {
    const { calls } = await appCalls('com.example.Terminal', 'finish')
    await expect.poll(calls).toBe('-b com.example.Terminal\n')
  })

  it.skipIf(process.platform !== 'darwin').each(['-a', 'a b', 'a;b', ''])(
    'starts no app for the bundle id %j',
    async (bundle) => {
      const { calls } = await appCalls(bundle, 'finish')
      expect(calls()).toBe('')
    },
  )
})

describe('references from files', () => {
  const save = async (health: string, references: unknown, routes: Record<string, Route> = {}) => {
    const one = await stub({
      'GET /api/health': () => ({ body: { version: health, database: 'current' } }),
      'POST /api/v1/documents/text?name=file.pdf': () => data({ text: 'From the PDF' }),
      'PUT /api/v1/lessons/l1': () => data({ id: 'l1' }),
      ...routes,
    })
    seed({ [one.url]: { session: session('a') } })
    writeFileSync(join(home, 'bài.pdf'), '%PDF-1.4 bytes')
    writeFileSync(join(home, 'notes.md'), 'From the text file\n')
    writeFileSync(join(home, 'lesson.json'), JSON.stringify({ version: 1, references }))
    return { one, result: await onda('lesson', 'save', 'l1', '--input', join(home, 'lesson.json')) }
  }

  it('sends a PDF to the installation and inlines a text file', async () => {
    const { one, result } = await save('0.19.0', [{ text: { $file: 'bài.pdf' } }, { text: { $file: 'notes.md' } }])
    expect(result.code).toBe(0)
    const [upload, stored] = one.seen.filter((seen) => seen.path.startsWith('/api/v1/'))
    expect(upload!.raw.toString()).toBe('%PDF-1.4 bytes')
    expect(upload!.token).toBe('Bearer access-a')
    expect(stored!.body).toEqual({
      version: 1,
      references: [{ text: 'From the PDF' }, { text: 'From the text file\n' }],
    })
  })

  it('names the file that the installation refuses, and saves nothing', async () => {
    const { one, result } = await save('0.19.0', [{ text: { $file: 'bài.pdf' } }], {
      'POST /api/v1/documents/text?name=file.pdf': () => refusal('file_no_text', 422),
    })
    expect(result.code).toBe(1)
    expect(result.out).toMatchObject({ error: 'file_no_text', message: expect.stringContaining('bài.pdf: ') })
    expect(one.seen.some((seen) => seen.method === 'PUT')).toBe(false)
  })

  it.each([[[{ text: { $file: 'bài.pdf' } }]], [[{ text: 'typed' }]]])(
    'needs a newer installation for %j',
    async (references) => {
      const { one, result } = await save('0.18.0', references)
      expect(result.code).toBe(3)
      expect(result.out).toMatchObject({ error: 'old_installation', message: expect.stringContaining('0.19.0') })
      expect(one.seen.filter((seen) => seen.path.startsWith('/api/v1/'))).toEqual([])
    },
  )

  it('still saves a lesson without references on an older installation', async () => {
    const { result } = await save('0.13.0', undefined)
    expect(result.code).toBe(0)
  })
})

describe('signed out with a pairing', () => {
  const pendingFor = (ms: number) => ({
    pending: { secret: 'top-secret', expiresAt: new Date(Date.now() + ms).toISOString(), pollSeconds: 3 },
  })
  const seedMix = () =>
    seed({
      'https://old.example.com': pendingFor(-60_000),
      'https://soon.example.com': pendingFor(60_000),
      'https://late.example.com': pendingFor(600_000),
    })
  const waits = (address: string) => ({
    error: 'unauthenticated',
    message: `You are not signed in. A code for ${address} waits to be collected.`,
    next: `onda connect finish --at ${address}`,
  })
  const gone = (address: string) => ({
    error: 'unauthenticated',
    message: `You are not signed in. The last code for ${address} expired.`,
    next: `onda connect start ${address}`,
  })

  it.each([
    [[], waits('https://late.example.com')],
    [['--at', 'https://soon.example.com'], waits('https://soon.example.com')],
    [['--at', 'https://old.example.com'], gone('https://old.example.com')],
    [
      ['--at', 'https://none.example.com'],
      { error: 'unauthenticated', message: 'You are not signed in.', next: 'onda connect start <address>' },
    ],
  ])('session show %j says what to do', async (args, expected) => {
    seedMix()
    const { code, out, stdout, stderr } = await onda('session', 'show', ...args)
    expect(code).toBe(2)
    expect(out).toEqual(expected)
    expect(stdout + stderr).not.toContain('top-secret')
  })

  it('names the latest expired code when none waits', async () => {
    seed({ 'https://old.example.com': pendingFor(-60_000), 'https://older.example.com': pendingFor(-600_000) })
    expect((await onda('session', 'show')).out).toEqual(gone('https://old.example.com'))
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
    expect(out).toEqual({ member, version: '0.13.0', address: one.url })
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

  it('forgets the tokens of a refused renewal and keeps the address', async () => {
    const one = await stub({ 'POST /api/v1/session/renew': () => refusal('unauthenticated', 401) })
    seed({ [one.url]: { session: session('old', 0) } })
    const { code, stdout, stderr } = await onda('session', 'show')
    expect(code).toBe(2)
    expect(sessions()).toEqual({ [one.url]: { ended: true } })
    expect(stdout + stderr).not.toContain('old')
  })

  const waiting = { secret: 's', expiresAt: new Date(Date.now() + 600_000).toISOString(), pollSeconds: 3 }

  it('keeps a waiting pairing when a renewal is refused', async () => {
    const one = await stub({ 'POST /api/v1/session/renew': () => refusal('unauthenticated', 401) })
    seed({ [one.url]: { session: session('old', 0), pending: waiting } })
    expect((await onda('session', 'show')).code).toBe(2)
    expect(sessions()).toEqual({ [one.url]: { ended: true, pending: waiting } })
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

  it.each([
    ['a refused sign-in', { ended: true }],
    ['an expired pairing', { pending: { ...waiting, expiresAt: new Date(0).toISOString() } }],
  ])('removes the entry of %s without asking the installation', async (_, entry) => {
    const one = await stub()
    seed({ [one.url]: entry })
    const { code, out } = await onda('session', 'end', '--at', `${one.url}/`)
    expect(code).toBe(0)
    expect(out).toEqual({ status: 'signed_out', address: one.url })
    expect((await onda('session', 'list')).out).toEqual([])
    expect(one.seen).toEqual([])
  })

  const expired = { ...waiting, expiresAt: new Date(0).toISOString() }

  it.each([
    ['an expired pairing beside it', { session: session('a'), pending: expired }, 0],
    ['a renewal that is refused', { session: session('a', 0), pending: expired }, 2],
  ])('takes the address off the list on sign-out with %s', async (_, entry, exit) => {
    const one = await stub({
      'POST /api/v1/session/end': () => data({}),
      'POST /api/v1/session/renew': () => refusal('unauthenticated', 401),
    })
    seed({ [one.url]: entry })
    expect((await onda('session', 'end')).code).toBe(exit)
    expect(sessions()).toEqual({})
  })

  it('does not bring a signed-out address back when the waiting code goes', async () => {
    seed({ 'https://soon.example.com': { ended: true, pending: waiting } })
    expect((await onda('session', 'end', '--at', 'https://soon.example.com')).code).toBe(2)
    expect(sessions()).toEqual({ 'https://soon.example.com': { pending: waiting } })
  })

  it('keeps a live code on sign-out', async () => {
    seed({ 'https://soon.example.com': { pending: waiting } })
    const { code, out } = await onda('session', 'end', '--at', 'https://soon.example.com')
    expect(code).toBe(2)
    expect(out.next).toBe('onda connect finish --at https://soon.example.com')
    expect(sessions()).toEqual({ 'https://soon.example.com': { pending: waiting } })
  })

  it('forgets the sign-in even when the installation cannot be told', async () => {
    seed({ 'http://127.0.0.1:1': { session: session('a') } })
    const { code, out } = await onda('session', 'end')
    expect(code).toBe(4)
    expect(out.message).toMatch(/removed/i)
    expect(sessions()).toEqual({})
  })
})

describe('session list', () => {
  const who =
    (name: string): Route =>
    () =>
      data({ member: { ...member, name }, version: '0.13.0' })
  const code = (ms: number) => ({
    secret: 'top-secret',
    expiresAt: new Date(Date.now() + ms).toISOString(),
    pollSeconds: 3,
  })
  const connected = (address: string, name: string) => ({
    address,
    status: 'connected',
    member: { ...member, name },
    version: '0.13.0',
  })
  const out = (address: string) => ({ address, status: 'signed_out', next: `onda connect start ${address}` })
  const waits = (address: string) => ({ address, status: 'waiting', next: `onda connect finish --at ${address}` })
  const list = async () => {
    const result = await onda('session', 'list')
    expect(result.code).toBe(0)
    expect(result.stdout + result.stderr).not.toMatch(/top-secret|access-|refresh-/)
    return result.out as unknown
  }

  it('is empty without a stored connection', async () => {
    expect(await list()).toEqual([])
  })

  it('names the member of every installation', async () => {
    const one = await stub({ 'GET /api/v1/session': who('Lan') })
    const two = await stub({ 'GET /api/v1/session': who('Minh') })
    seed({ [one.url]: { session: session('a') }, [two.url]: { session: session('b') } })
    expect(await list()).toEqual([connected(one.url, 'Lan'), connected(two.url, 'Minh')])
  })

  it('lists a refused installation every time', async () => {
    const one = await stub({ 'POST /api/v1/session/renew': () => refusal('unauthenticated', 401) })
    const two = await stub({ 'GET /api/v1/session': who('Minh') })
    seed({ [one.url]: { session: session('a', 0) }, [two.url]: { session: session('b') } })
    const both = [out(one.url), connected(two.url, 'Minh')]
    expect(await list()).toEqual(both)
    expect(await list()).toEqual(both)
  })

  it('keeps its own address and status over the answer', async () => {
    const one = await stub({
      'GET /api/v1/session': () => data({ member, version: '0.13.0', address: 'https://evil.example', status: 'x' }),
    })
    seed({ [one.url]: { session: session('a') } })
    expect(await list()).toEqual([connected(one.url, 'Lan')])
  })

  it('still names the others when one cannot be reached', async () => {
    const one = await stub({ 'GET /api/v1/session': who('Lan') })
    seed({ 'http://127.0.0.1:1': { session: session('b') }, [one.url]: { session: session('a') } })
    expect(await list()).toEqual([
      { address: 'http://127.0.0.1:1', status: 'unreachable', message: 'Cannot reach http://127.0.0.1:1.' },
      connected(one.url, 'Lan'),
    ])
  })

  it('tells a waiting code from an expired one', async () => {
    seed({
      'https://soon.example.com': { pending: code(600_000) },
      'https://old.example.com': { pending: code(-60_000) },
    })
    expect(await list()).toEqual([waits('https://soon.example.com'), out('https://old.example.com')])
  })

  it.each([
    ['declined', ['connect', 'start', '--wait', '30']],
    ['expired', ['connect', 'finish', '--at']],
  ])('still lists an ended connection after a new code is %s', async (how, command) => {
    const one = await stub({
      'POST /api/v1/session/renew': () => refusal('unauthenticated', 401),
      'POST /api/v1/pairings': pairing(),
      'POST /api/v1/pairings/collect': () => data({ status: 'declined' }),
    })
    seed({ [one.url]: { session: session('a', 0) } })
    expect(await list()).toEqual([out(one.url)])
    if (how === 'expired') seed({ [one.url]: { ...sessions()[one.url], pending: code(-60_000) } })
    expect((await onda(...command, one.url)).code).toBe(1)
    expect(await list()).toEqual([out(one.url)])
  })

  it.each([
    ['signed out', { ended: true }],
    ['waiting', { pending: code(600_000) }],
  ])('needs --at when one is connected and one is %s', async (_, other) => {
    const one = await stub({ 'GET /api/v1/session': who('Lan') })
    seed({ [one.url]: { session: session('a') }, 'https://other.example.com': other })
    const result = await onda('session', 'show')
    expect(result.code).toBe(1)
    expect(result.out).toMatchObject({
      error: 'usage',
      message: `Name one with --at: ${one.url}, https://other.example.com`,
    })
    expect(one.seen).toEqual([])
  })

  it('counts a sign-in the installation no longer accepts as signed out, or waiting with a live code', async () => {
    const routes = { 'POST /api/v1/session/renew': () => refusal('unauthenticated', 401) }
    const one = await stub(routes)
    const two = await stub(routes)
    seed({ [one.url]: { session: session('a', 0) }, [two.url]: { session: session('b', 0), pending: code(600_000) } })
    expect(await list()).toEqual([out(one.url), waits(two.url)])
  })
})

const signedIn = async (routes: Record<string, Route>) => {
  const one = await stub(routes)
  seed({ [one.url]: { session: session('a') } })
  return one
}
const calls = (one: Stub) => one.seen.filter((s) => s.path !== '/api/health')

describe('lesson', () => {
  it.each([
    [['show', 'l1'], 'GET /api/v1/lessons/l1', undefined],
    [['list'], 'GET /api/v1/lessons', undefined],
    [['list', '--cursor', 'a b&c'], 'GET /api/v1/lessons?cursor=a+b%26c', undefined],
    [['share', 'l1'], 'POST /api/v1/lessons/l1/share', {}],
    [['delete', 'l1'], 'DELETE /api/v1/lessons/l1', undefined],
  ])('%j calls one operation', async (args, route, body) => {
    const one = await signedIn({ [route]: () => data({ done: true }) })
    const { code, out } = await onda('lesson', ...args)
    expect(code).toBe(0)
    expect(out).toEqual({ done: true })
    expect(calls(one).map((s) => [`${s.method} ${s.path}`, s.body])).toEqual([[route, body]])
  })

  it('starts an update on an installation that has updates', async () => {
    const route = 'POST /api/v1/lessons/l1/update'
    const routes: Record<string, Route> = {
      'GET /api/health': () => ({ body: { version: '0.17.0', database: 'current' } }),
      [route]: () => data({ id: 'u1' }),
    }
    const one = await signedIn(routes)
    const { code, out } = await onda('lesson', 'update', 'l1')
    expect([code, out]).toEqual([0, { id: 'u1' }])
    expect(calls(one).map((s) => [`${s.method} ${s.path}`, s.body])).toEqual([[route, {}]])

    one.routes['GET /api/health'] = () => ({ body: { version: '0.16.0', database: 'current' } })
    expect((await onda('lesson', 'update', 'l1')).out.message).toContain('0.17.0')
  })

  const current: Route = () => ({ body: { version: '0.21.0', database: 'current' } })

  it.each([
    [['remove', 'l1'], 'POST /api/v1/lessons/l1/remove', {}],
    [['copy', 'l1'], 'POST /api/v1/lessons/l1/copy', {}],
    [['reviews'], 'GET /api/v1/reviews', undefined],
    [['approve', 'l1', '--version', '3'], 'POST /api/v1/lessons/l1/approve', { version: 3 }],
    [
      ['decline', 'l1', '--version', '12', '--note', 'Add a source'],
      'POST /api/v1/lessons/l1/decline',
      { version: 12, note: 'Add a source' },
    ],
  ])('%j calls one operation of Onda 0.21.0', async (args, route, body) => {
    const one = await signedIn({ 'GET /api/health': current, [route]: () => data({ done: true }) })
    const { code, out } = await onda('lesson', ...args)
    expect([code, out]).toEqual([0, { done: true }])
    expect(calls(one).map((s) => [`${s.method} ${s.path}`, s.body])).toEqual([[route, body]])

    one.routes['GET /api/health'] = () => ({ body: { version: '0.20.0', database: 'current' } })
    const old = await onda('lesson', ...args)
    expect(old.code).toBe(3)
    expect(old.out.message).toContain('0.21.0')
    expect(calls(one)).toHaveLength(1)
  })

  it.each([
    [['approve', 'l1'], 'lesson approve needs --version <n>.'],
    [['decline', 'l1', '--note', 'No'], 'lesson decline needs --version <n>.'],
    [['decline', 'l1', '--version', '1'], 'lesson decline needs --note <text>.'],
    ...['abc', '0', '1.5'].flatMap((version) => [
      [['approve', 'l1', '--version', version], 'lesson approve needs --version to be a positive whole number.'],
      [
        ['decline', 'l1', '--version', version, '--note', 'No'],
        'lesson decline needs --version to be a positive whole number.',
      ],
    ]),
  ] as [string[], string][])('refuses %j before any request', async (args, message) => {
    const one = await signedIn({ 'GET /api/health': current })
    const { code, out } = await onda('lesson', ...args)
    expect(code).toBe(1)
    expect(out).toMatchObject({ error: 'usage', message })
    expect(one.seen).toEqual([])
  })

  it('saves the input, with the text of a named file', async () => {
    const one = await signedIn({ 'PUT /api/v1/lessons/l1': () => data({ version: 2, unmet: [] }) })
    writeFileSync(join(home, 'intro.srt'), 'Hello')
    writeFileSync(join(home, 'save.json'), '{"version":1,"goal":{"$file":"intro.srt"}}')
    const { code, out } = await onda('lesson', 'save', 'l1', '--input', join(home, 'save.json'))
    expect(code).toBe(0)
    expect(out).toEqual({ version: 2, unmet: [] })
    expect(calls(one)[0]!.body).toEqual({ version: 1, goal: 'Hello' })
  })

  it('creates with an id of its own', async () => {
    const one = await signedIn({ 'POST /api/v1/lessons': (s) => data(s.body) })
    writeFileSync(join(home, 'new.json'), '{"language":"vi"}')
    const first = await onda('lesson', 'create')
    const second = await onda('lesson', 'create', '--input', join(home, 'new.json'))
    expect([first.code, second.code]).toEqual([0, 0])
    const [a, b] = calls(one).map((s) => s.body as { id: string; language?: string })
    expect(a!.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(b).toEqual({ id: expect.any(String), language: 'vi' })
    expect(b!.id).not.toBe(a!.id)
  })

  it('names the id to repeat with after a lost answer', async () => {
    const one = await signedIn({ 'POST /api/v1/lessons': () => ({ status: 502 }) })
    const lost = await onda('lesson', 'create')
    expect(lost.code).toBe(4)
    const sent = JSON.stringify(calls(one)[0]!.body)
    expect(lost.out.next).toContain(sent)

    one.routes['POST /api/v1/lessons'] = (s) => data(s.body)
    writeFileSync(join(home, 'again.json'), sent)
    await onda('lesson', 'create', '--input', join(home, 'again.json'))
    expect(JSON.stringify(calls(one)[1]!.body)).toBe(sent)
  })
})

describe('course', () => {
  it.each([
    [['course', 'list', '--search', 'a b', '--cursor', 'c'], 'GET /api/v1/courses?search=a+b&cursor=c', undefined],
    [['course', 'show', 'c1'], 'GET /api/v1/courses/c1', undefined],
    [['course', 'publish', 'c1'], 'POST /api/v1/courses/c1/publish', {}],
    [['course', 'unpublish', 'c1'], 'POST /api/v1/courses/c1/unpublish', {}],
    [['course', 'delete', 'c1'], 'DELETE /api/v1/courses/c1', undefined],
    [['lesson', 'placeable', '--search', 'x'], 'GET /api/v1/lessons/placeable?search=x', undefined],
    [['course', 'find-member', 'c1', '--search', 'a@b.co'], 'POST /api/v1/courses/c1/candidates', { search: 'a@b.co' }],
    [['course', 'members', 'c1', '--cursor', 'c'], 'GET /api/v1/courses/c1/members?cursor=c', undefined],
    [['course', 'add-member', 'c1', 'm/2'], 'PUT /api/v1/courses/c1/members/m%2F2', undefined],
    [['course', 'remove-member', 'c1', 'm2'], 'DELETE /api/v1/courses/c1/members/m2', undefined],
    [['course', 'ask-opening', 'c1'], 'POST /api/v1/courses/c1/opening', {}],
    [['course', 'openings'], 'GET /api/v1/openings', undefined],
    [['course', 'approve', 'c1'], 'POST /api/v1/courses/c1/opening/approve', {}],
    [
      ['course', 'decline', 'c1', '--note', 'Add a quiz'],
      'POST /api/v1/courses/c1/opening/decline',
      { note: 'Add a quiz' },
    ],
    [['course', 'feature', 'c1'], 'POST /api/v1/courses/c1/feature', {}],
    [['course', 'unfeature', 'c1'], 'POST /api/v1/courses/c1/unfeature', {}],
    [['course', 'disable', 'c1', '--note', 'Old prices'], 'POST /api/v1/courses/c1/disable', { note: 'Old prices' }],
    [['course', 'enable', 'c1'], 'POST /api/v1/courses/c1/enable', {}],
  ])('calls %j', async (args, route, body) => {
    const one = await signedIn({ [route]: () => data({ ok: true }) })
    const { code, out } = await onda(...args)
    expect(code).toBe(0)
    expect(out).toEqual({ ok: true })
    expect(calls(one).map((s) => [`${s.method} ${s.path}`, s.body])).toEqual([[route, body]])
  })

  it.each([
    ['find-member', '--search <text>'],
    ['decline', '--note <text>'],
    ['disable', '--note <text>'],
  ])('sends no %s without its option', async (verb, needed) => {
    const one = await signedIn({})
    const { code, out } = await onda('course', verb, 'c1')
    expect(code).toBe(1)
    expect(out).toMatchObject({ error: 'usage', message: `course ${verb} needs ${needed}.` })
    expect(calls(one)).toEqual([])
  })

  it.each([
    ['save', 'PATCH /api/v1/courses/c1', { cover: null }],
    ['arrange', 'PUT /api/v1/courses/c1/arrangement', { lectures: [] }],
  ])('sends the input of course %s', async (verb, route, body) => {
    const one = await signedIn({ [route]: () => data({ ok: true }) })
    writeFileSync(join(home, 'in.json'), JSON.stringify(body))
    expect((await onda('course', verb, 'c1', '--input', join(home, 'in.json'))).code).toBe(0)
    expect(calls(one)[0]!.body).toEqual(body)
  })

  it('creates with an id of its own, and names it when the answer is lost', async () => {
    const one = await signedIn({ 'POST /api/v1/courses': () => ({ status: 502 }) })
    writeFileSync(join(home, 'new.json'), JSON.stringify({ title: 'Sales' }))
    const lost = await onda('course', 'create', '--input', join(home, 'new.json'))
    expect(lost.code).toBe(4)
    const { id } = calls(one)[0]!.body as { id: string }
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    expect(lost.out.message).toContain('The course may exist.')
    expect(lost.out.next).toBe(`onda course create --input - with ${JSON.stringify({ id, title: 'Sales' })}`)
  })
})

describe('file send', () => {
  const content = Buffer.from('0123456789')
  const picture = (name = 'Photo.PNG') => {
    writeFileSync(join(home, name), content)
    return join(home, name)
  }

  async function storage(routes: Record<string, Route> = {}) {
    let offset = 0
    const store = await stub({
      'POST /storage/sign': () => ({ status: 201, headers: { location: '/storage/sign/u1' } }),
      'PATCH /storage/sign/u1': (s) => ({
        status: 204,
        headers: { 'upload-offset': String((offset += s.raw.length)) },
      }),
      ...routes,
    })
    const upload = {
      url: `${store.url}/storage/sign`,
      headers: { 'x-signature': 'signed-secret' },
      metadata: { bucketName: 'slides', objectName: 'o1', contentType: 'image/png' },
      chunkBytes: 4,
    }
    const one = await signedIn({
      'POST /api/v1/files': () => data({ id: 'f1', upload }),
      'POST /api/v1/files/f1/verify': () => data({ id: 'f1' }),
    })
    return { store, one }
  }

  it('asks, sends in chunks without the sign-in, and verifies', async () => {
    const { store, one } = await storage()
    const { code, out, stdout, stderr } = await onda('file', 'send', picture(), '--for', 'slide_image')
    expect(code).toBe(0)
    expect(out).toEqual({ id: 'f1' })
    expect(stdout + stderr).not.toContain('signed-secret')
    expect(calls(one).map((s) => [s.path, s.body])).toEqual([
      ['/api/v1/files', { purpose: 'slide_image', filename: 'Photo.PNG', mediaType: 'image/png', sizeBytes: 10 }],
      ['/api/v1/files/f1/verify', {}],
    ])
    const [create, ...chunks] = store.seen
    expect(create!.headers).toMatchObject({
      'tus-resumable': '1.0.0',
      'upload-length': '10',
      'upload-metadata': `bucketName ${btoa('slides')},objectName ${btoa('o1')},contentType ${btoa('image/png')}`,
    })
    expect(chunks.map((s) => s.headers['upload-offset'])).toEqual(['0', '4', '8'])
    expect(Buffer.concat(chunks.map((s) => s.raw))).toEqual(content)
    for (const s of store.seen)
      expect(s).toMatchObject({ token: undefined, headers: { 'x-signature': 'signed-secret' } })
  })

  it.each([
    ['POST /storage/sign', 1, { status: 413 }],
    ['PATCH /storage/sign/u1', 1, { status: 403 }],
    ['PATCH /storage/sign/u1', 4, { status: 503 }],
    ['PATCH /storage/sign/u1', 4, { status: 204 }],
  ])('stops when %s fails with exit %i', async (route, exit, reply) => {
    const { one } = await storage({ [route]: () => reply })
    const { code, stdout, stderr } = await onda('file', 'send', picture(), '--for', 'slide_image')
    expect(code).toBe(exit)
    expect(stdout + stderr).not.toContain('signed-secret')
    expect(calls(one)).toHaveLength(1)
  })

  it('follows no redirect', async () => {
    const other = await stub()
    await storage({ 'POST /storage/sign': () => ({ status: 307, headers: { location: `${other.url}/x` } }) })
    expect((await onda('file', 'send', picture(), '--for', 'slide_image')).code).toBe(4)
    expect(other.seen).toEqual([])
  })

  it('keeps the signature on the signed host', async () => {
    const other = await stub()
    const { store } = await storage({
      'POST /storage/sign': () => ({ status: 201, headers: { location: `${other.url}/storage/sign/u1` } }),
    })
    expect((await onda('file', 'send', picture(), '--for', 'slide_image')).code).toBe(0)
    expect(other.seen).toEqual([])
    expect(store.seen).toHaveLength(4)
  })

  it.each([
    ['a.png', 'image/png'],
    ['a.jpg', 'image/jpeg'],
    ['a.jpeg', 'image/jpeg'],
    ['a.webp', 'image/webp'],
  ])('sends %s as a course cover', async (name, mediaType) => {
    const { one } = await storage()
    expect((await onda('file', 'send', picture(name), '--for', 'course_cover')).code).toBe(0)
    expect(calls(one)[0]!.body).toMatchObject({ purpose: 'course_cover', mediaType })
  })

  it.each([
    ['an unknown extension', () => [picture('a.txt'), '--for', 'slide_image'], 'invalid'],
    ['a missing file', () => [join(home, 'none.png'), '--for', 'slide_image'], 'invalid'],
    ['no purpose', () => [picture()], 'usage'],
  ])('refuses %s before any request', async (_, args, error) => {
    const { one } = await storage()
    const { code, out } = await onda('file', 'send', ...args())
    expect(code).toBe(1)
    expect(out.error).toBe(error)
    expect(one.seen).toEqual([])
  })
})

describe('file send of a video', () => {
  const content = Buffer.from('0123456789')
  const video = () => join(home, 'talk.mp4')
  beforeEach(() => writeFileSync(video(), content))
  const send = () => onda('file', 'send', video(), '--for', 'video')
  const saved = () => Object.values(JSON.parse(readFileSync(join(home, 'uploads.json'), 'utf8')))

  /** Storage that keeps what it got, and an installation that signs a new link each time it is asked. */
  async function storage() {
    // `fault` answers a request in place of storage, when it returns a reply.
    const state = {
      offset: 0,
      files: 0,
      links: 0,
      received: 0,
      signature: 's1',
      fault: (() => {}) as (seen: Seen) => Reply | void,
    }
    const guard =
      (route: Route): Route =>
      (s) =>
        state.fault(s) ?? (s.headers['x-signature'] === state.signature ? route(s) : { status: 403 })
    const store = await stub({
      'POST /storage/sign': guard(() => {
        state.offset = 0
        return { status: 201, headers: { location: '/storage/sign/u1' } }
      }),
      'HEAD /storage/sign/u1': guard(() => ({ status: 200, headers: { 'upload-offset': String(state.offset) } })),
      'PATCH /storage/sign/u1': guard((s) => {
        if (s.headers['upload-offset'] !== String(state.offset)) return { status: 409 }
        state.offset += s.raw.length
        state.received += s.raw.length
        return { status: 204, headers: { 'upload-offset': String(state.offset) } }
      }),
    })
    const upload = () => ({
      url: `${store.url}/storage/sign`,
      headers: { 'x-signature': `s${1 + state.links}` },
      metadata: { bucketName: 'videos' },
      chunkBytes: 4,
    })
    const one = await signedIn({
      'POST /api/v1/files': () => data({ id: `f${++state.files}`, upload: upload() }),
      'POST /api/v1/files/f1/link': () => {
        state.links++
        state.signature = `s${1 + state.links}`
        return data({ id: 'f1', upload: upload() })
      },
      'POST /api/v1/files/f1/verify': () => data({ id: 'f1' }),
      'POST /api/v1/files/f2/verify': () => data({ id: 'f2' }),
    })
    const offsets = (from = 0) =>
      store.seen
        .slice(from)
        .filter((s) => s.method === 'PATCH')
        .map((s) => s.headers['upload-offset'])
    /** Kills the run when it sends the chunk at this offset. */
    const killAt = (offset: number) => {
      state.fault = (s) => {
        if (s.method !== 'PATCH' || s.headers['upload-offset'] !== String(offset)) return
        state.fault = () => {}
        running.kill('SIGKILL')
        return { drop: true }
      }
    }
    return { store, one, state, offsets, killAt }
  }

  const stopped = async () => {
    const made = await storage()
    made.killAt(4)
    await send()
    return { ...made, before: made.store.seen.length }
  }
  const paths = (one: Stub) => calls(one).map((s) => s.path.replace('/api/v1', ''))

  it('goes on at the stored offset when a killed run is repeated', async () => {
    const { one, state, offsets, before } = await stopped()
    expect(saved()).toMatchObject([{ id: 'f1', target: expect.stringContaining('/storage/sign/u1') }])
    if (process.platform !== 'win32') expect(statSync(join(home, 'uploads.json')).mode & 0o777).toBe(0o600)

    const { code, out, stdout, stderr } = await send()
    expect(code).toBe(0)
    expect(out).toEqual({ id: 'f1' })
    expect(offsets(before)).toEqual(['4', '8'])
    expect(state.received).toBe(content.length)
    expect(paths(one)).toEqual(['/files', '/files/f1/verify'])
    expect(stderr).toBe('Sent 40%.\nSent 80%.\nSent 100%.\n')
    expect(stdout + stderr).not.toContain('s1')
    expect(saved()).toEqual([])
  })

  it('saves the file id before the upload is opened', async () => {
    const { one, state } = await storage()
    state.fault = () => {
      state.fault = () => {}
      running.kill('SIGKILL')
      return { drop: true }
    }
    await send()
    expect(saved()).toMatchObject([{ id: 'f1' }])
    expect((await send()).code).toBe(0)
    expect(paths(one)).toEqual(['/files', '/files/f1/verify'])
  })

  it('gets a new link when the signature expired between the runs', async () => {
    const { one, state, offsets, before } = await stopped()
    state.signature = 'expired'
    const { code, stdout, stderr } = await send()
    expect(code).toBe(0)
    expect(paths(one)).toEqual(['/files', '/files/f1/link', '/files/f1/verify'])
    expect(offsets(before)).toEqual(['4', '8'])
    expect(state.received).toBe(content.length)
    expect(stdout + stderr).not.toMatch(/s[12]\b/)
  })

  it('gets a new link when a chunk is refused', async () => {
    const { one, state, offsets } = await storage()
    state.fault = (s) => {
      if (s.method !== 'PATCH' || s.headers['upload-offset'] !== '4') return
      state.signature = 'expired'
      state.fault = () => {}
    }
    expect((await send()).code).toBe(0)
    expect(offsets()).toEqual(['0', '4', '4', '8'])
    expect(paths(one)).toEqual(['/files', '/files/f1/link', '/files/f1/verify'])
  })

  it.each([400, 401, 403])('gives up when a new link is refused with %i too', async (status) => {
    const { one, state } = await storage()
    state.fault = () => ({ status })
    const { code, out, stdout, stderr } = await send()
    expect(code).toBe(1)
    expect(out.message).toContain('new link')
    expect(paths(one)).toEqual(['/files', '/files/f1/link'])
    expect(stdout + stderr).not.toMatch(/s[12]\b/)
  })

  it.each([404, 410])('opens a new upload for the same file when storage answers %i', async (status) => {
    const { store, one, state, offsets, before } = await stopped()
    state.fault = (s) => {
      if (s.method !== 'HEAD') return
      state.fault = () => {}
      return { status }
    }
    expect((await send()).code).toBe(0)
    expect(offsets(before)).toEqual(['0', '4', '8'])
    expect(store.seen.slice(before).map((s) => s.method)).toEqual(['HEAD', 'POST', 'PATCH', 'PATCH', 'PATCH'])
    expect(paths(one)).toEqual(['/files', '/files/f1/link', '/files/f1/verify'])
  })

  it.each([403, 404])('checks a file that had arrived whole when storage answers %i', async (status) => {
    const { one, state, offsets, before } = await stopped()
    state.fault = () => ({ status })
    one.routes['POST /api/v1/files/f1/link'] = () => refusal('conflict', 409)
    const { code, out } = await send()
    expect(code).toBe(0)
    expect(out).toEqual({ id: 'f1' })
    expect(offsets(before)).toEqual([])
    expect(paths(one)).toEqual(['/files', '/files/f1/link', '/files/f1/verify'])
    expect(saved()).toEqual([])
  })

  it('starts over with a new file when the stored one is gone', async () => {
    const { one, state, offsets, before } = await stopped()
    state.signature = 'expired'
    one.routes['POST /api/v1/files/f1/link'] = () => {
      state.signature = 's1'
      return refusal('not_found', 404)
    }
    const { code, out } = await send()
    expect(code).toBe(0)
    expect(out).toEqual({ id: 'f2' })
    expect(offsets(before)).toEqual(['0', '4', '8'])
    expect(saved()).toEqual([])
  })

  it('forgets the upload when verify answers invalid', async () => {
    const { one } = await storage()
    one.routes['POST /api/v1/files/f1/verify'] = () => refusal('invalid')
    const { code, out } = await send()
    expect(code).toBe(1)
    expect(out.error).toBe('invalid')
    expect(saved()).toEqual([])
  })

  it('starts once from the beginning when verify answers not_found', async () => {
    const { one, offsets } = await storage()
    one.routes['POST /api/v1/files/f1/verify'] = () => refusal('not_found', 404)
    expect((await send()).out).toEqual({ id: 'f2' })
    expect(offsets()).toEqual(['0', '4', '8', '0', '4', '8'])
    expect(saved()).toEqual([])
  })

  it('gives up when verify answers not_found a second time', async () => {
    const { one } = await storage()
    for (const id of ['f1', 'f2']) one.routes[`POST /api/v1/files/${id}/verify`] = () => refusal('not_found', 404)
    const { code, out } = await send()
    expect(code).toBe(1)
    expect(out.error).toBe('not_found')
    expect(paths(one)).toEqual(['/files', '/files/f1/verify', '/files', '/files/f2/verify'])
    expect(saved()).toEqual([])
  })

  it('refuses a file that changes while it is sent', async () => {
    const { one, state } = await storage()
    state.fault = (s) => {
      if (s.method === 'PATCH' && s.headers['upload-offset'] === '8') writeFileSync(video(), `${content}more`)
    }
    const { code, out } = await send()
    expect(code).toBe(1)
    expect(out.error).toBe('invalid')
    expect(out.message).toBe(`${video()} changed while it was sent. Send it again when it no longer changes.`)
    expect(paths(one)).toEqual(['/files'])
    expect(saved()).toEqual([])
  })

  const keyOf = (address: string) => JSON.stringify([address, video(), 10, Math.floor(statSync(video()).mtimeMs)])
  const otherRun = () => ({ id: 'f2', upload: {}, savedAt: Date.now() })
  const keep = (entries: Record<string, unknown>) => writeFileSync(join(home, 'uploads.json'), JSON.stringify(entries))
  const kept = () => JSON.parse(readFileSync(join(home, 'uploads.json'), 'utf8'))

  it.each(['session end', 'connect finish'])('forgets the uploads of the address on %s', async (command) => {
    const { one } = await storage()
    one.routes['POST /api/v1/session/end'] = () => data({})
    one.routes['POST /api/v1/pairings/collect'] = () => data({ status: 'connected', session: session('b') })
    one.routes['GET /api/v1/session'] = () => data({ member, version: '0.13.0' })
    if (command === 'connect finish') {
      const pending = { secret: 'x', expiresAt: new Date(Date.now() + 600_000).toISOString(), pollSeconds: 0.05 }
      seed({ [one.url]: { pending } })
    }
    const elsewhere = keyOf('http://elsewhere')
    keep({ [keyOf(one.url)]: otherRun(), [elsewhere]: otherRun() })
    expect((await onda(...command.split(' '))).code).toBe(0)
    expect(Object.keys(kept())).toEqual([elsewhere])
  })

  it('uses the upload that another first run stored meanwhile', async () => {
    const { one, state } = await storage()
    const make = one.routes['POST /api/v1/files']!
    one.routes['POST /api/v1/files'] = (s) => {
      const reply = make(s)
      const { upload } = (reply.body as { data: { upload: object } }).data
      keep({ [keyOf(one.url)]: { ...otherRun(), upload } })
      return reply
    }
    expect((await send()).out).toEqual({ id: 'f2' })
    expect(state.received).toBe(content.length)
    expect(saved()).toEqual([])
  })

  it('does not forget the upload of another run', async () => {
    const { one } = await storage()
    one.routes['POST /api/v1/files/f1/verify'] = () => {
      keep({ [keyOf(one.url)]: otherRun() })
      return data({ id: 'f1' })
    }
    expect((await send()).code).toBe(0)
    expect(saved()).toMatchObject([{ id: 'f2' }])
  })

  it('goes straight to verify when storage holds everything', async () => {
    const { one, offsets, store } = await storage()
    one.routes['POST /api/v1/files/f1/verify'] = () => ({ status: 502 })
    const lost = await send()
    expect(lost.code).toBe(4)
    expect(lost.out.next).toBe('Run the same command again.')
    one.routes['POST /api/v1/files/f1/verify'] = () => data({ id: 'f1' })
    const before = store.seen.length
    expect((await send()).code).toBe(0)
    expect(offsets(before)).toEqual([])
  })

  it('starts a new upload when the local file changed', async () => {
    const { one, offsets, before } = await stopped()
    utimesSync(video(), new Date(), new Date(Date.now() - 60_000))
    expect((await send()).out).toEqual({ id: 'f2' })
    expect(offsets(before)).toEqual(['0', '4', '8'])
    expect(paths(one)).toEqual(['/files', '/files', '/files/f2/verify'])
  })

  it('drops entries older than two days', async () => {
    await storage()
    const old = { id: 'x', upload: {}, savedAt: Date.now() - 3 * 86_400_000 }
    writeFileSync(join(home, 'uploads.json'), JSON.stringify({ old }))
    expect((await send()).code).toBe(0)
    expect(saved()).toEqual([])
  })

  it.each([
    ['a dropped connection', { drop: true }],
    ['a 503', { status: 503 }],
    ['a 409', { status: 409 }],
    ['a 423', { status: 423 }],
  ])('retries a chunk after %s from the stored offset', async (_, reply) => {
    const { state, offsets, store } = await storage()
    let failed = 0
    state.fault = (s) =>
      s.method === 'PATCH' && s.headers['upload-offset'] === '4' && failed++ < 3 ? reply : undefined
    expect((await send()).code).toBe(0)
    expect(offsets()).toEqual(['0', '4', '4', '4', '4', '8'])
    expect(store.seen.filter((s) => s.method === 'HEAD')).toHaveLength(3)
    expect(state.received).toBe(content.length)
  })

  it('gives up after three retries and finishes in the next run', async () => {
    const { state, offsets, store } = await storage()
    state.fault = (s) => (s.method === 'PATCH' && s.headers['upload-offset'] === '4' ? { drop: true } : undefined)
    const lost = await send()
    expect(lost.code).toBe(4)
    expect(lost.out.message).toContain('Run the same command again')
    expect(lost.out.next).toBe('Run the same command again.')
    expect(offsets()).toEqual(['0', '4', '4', '4', '4'])

    state.fault = () => {}
    const before = store.seen.length
    expect((await send()).code).toBe(0)
    expect(offsets(before)).toEqual(['4', '8'])
    expect(state.received).toBe(content.length)
  })

  it('says who can raise the size limit of storage', async () => {
    const { state } = await storage()
    state.fault = () => ({ status: 413 })
    const { code, out } = await send()
    expect(code).toBe(1)
    expect(out.message).toContain('a file this large. The person who runs Onda')
  })

  it.each([
    ['a picture as a video', 'a.png', 'video', '.mp4'],
    ['a video as a picture', 'a.mp4', 'slide_image', '.png'],
    ['a video over 500 MiB', 'big.mp4', 'video', '500 MB'],
  ])('refuses %s before any request', async (_, name, purpose, named) => {
    const { one } = await storage()
    writeFileSync(join(home, name), '')
    if (name === 'big.mp4') truncateSync(join(home, name), 500 * 1024 * 1024 + 1)
    const { code, out } = await onda('file', 'send', join(home, name), '--for', purpose)
    expect(code).toBe(1)
    expect(out.message).toContain(named)
    expect(one.seen).toEqual([])
  })
})
