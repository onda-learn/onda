import { CliError, exitCodes, invalid, signedOut, unreachable, usage } from './errors.ts'
import { read, update, type Entries, type Session } from './store.ts'
import { version } from './version.ts'

export type Operation = { method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; path: string }

const timeoutMs = 30_000
// Shorter than the age at which another process takes the lock over.
const renewTimeoutMs = 20_000
const renewBeforeMs = 60_000
const local = ['localhost', '127.0.0.1', '[::1]']

export function normaliseAddress(address: string): string {
  const url = URL.parse(address)
  const secure = url?.protocol === 'https:' || (url?.protocol === 'http:' && local.includes(url.hostname))
  if (!url || !secure || url.username || url.password || url.pathname !== '/' || url.search || url.hash)
    throw invalid('Give the address as https://host, without a path. Plain http works only on this machine.')
  return url.origin
}

// A code already given out is a shorter way back than a new one.
function notSignedIn(entries: Entries, addresses: string[]) {
  const [latest] = addresses
    .flatMap((address) => {
      const pending = entries[address]?.pending
      return pending ? [{ address, end: Date.parse(pending.expiresAt) }] : []
    })
    .sort((a, b) => b.end - a.end)
  if (!latest) return signedOut('You are not signed in.')
  const { address, end } = latest
  return end > Date.now()
    ? signedOut(
        `You are not signed in. A code for ${address} waits to be collected.`,
        `onda connect finish --at ${address}`,
      )
    : signedOut(`You are not signed in. The last code for ${address} expired.`, `onda connect start ${address}`)
}

/** The stored installation a command means: the named one, or the only one that fits. */
export async function chooseAddress(at: string | undefined, kind: 'session' | 'pending'): Promise<string> {
  const entries = await read()
  const stored = at ? [normaliseAddress(at)] : Object.keys(entries)
  const found = stored.filter((address) => entries[address]?.[kind])
  // A signed-out or waiting installation still counts, or a command reaches another one unasked.
  const choices = kind === 'session' && found.length ? stored : found
  if (choices.length > 1) throw usage(`Name one with --at: ${choices.join(', ')}`)
  if (found[0]) return found[0]
  if (kind === 'session') throw notSignedIn(entries, stored)
  throw usage('No pairing is waiting.', 'onda connect start <address>')
}

async function fetchJson(url: string, init: RequestInit, timeout: number) {
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      // A redirect could carry the secret or a token to an address the member never named.
      redirect: 'manual',
      signal: AbortSignal.timeout(timeout),
      headers: { ...init.headers, 'user-agent': `onda-cli/${version}` },
    })
  } catch {
    throw unreachable(`Cannot reach ${new URL(url).origin}.`)
  }
  if (response.status >= 300 && response.status < 400)
    throw unreachable(`${new URL(url).origin} answered with a redirect. Check the address.`)
  const body = await response.json().catch(() => null)
  if (response.status >= 500 || typeof body !== 'object' || body === null)
    throw unreachable(`${new URL(url).origin} did not answer as a working Onda installation.`)
  return body as Record<string, unknown>
}

const messages: Record<string, string> = {
  unauthenticated: 'The sign-in is no longer valid.',
  forbidden: 'You may not do this.',
  not_admin: 'Only an admin may do this.',
  not_found: 'Onda found nothing there that you may see.',
  conflict: 'Onda cannot do this in the current state.',
  invalid: 'Onda refused the input.',
  daily_limit: 'A limit is reached. Try again later.',
  unsupported_file: 'Onda reads the text of a PDF, DOCX, Markdown or plain text file, and this is none of them.',
  file_too_large: 'The file is larger than 4 MB, or holds too many pages.',
  file_no_text: 'The file holds no text. A scan is a picture.',
  file_unreadable: 'Onda cannot read the file. It may be damaged or protected by a password.',
  text_too_long: 'The text of the file is over 30,000 characters. Use a shorter file, or split it.',
}

/** One operation below /api/v1. Returns its data, or throws the refusal. */
export async function request<T>(
  address: string,
  { method, path }: Operation,
  { token, body, timeout = timeoutMs }: { token?: string; body?: unknown; timeout?: number } = {},
): Promise<T> {
  // Bytes are a file, sent as they are.
  const file = body instanceof Uint8Array
  const answer = await fetchJson(
    `${address}/api/v1${path}`,
    {
      method,
      body: body === undefined ? undefined : file ? (body as Uint8Array<ArrayBuffer>) : JSON.stringify(body),
      headers: {
        ...(body === undefined ? {} : { 'content-type': file ? 'application/octet-stream' : 'application/json' }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    },
    timeout,
  )
  if (answer.success === true) return answer.data as T
  if (answer.success !== false || typeof answer.error !== 'string')
    throw unreachable(`${address} did not answer as a working Onda installation.`)
  const exit = answer.error === 'unauthenticated' ? exitCodes.signedOut : exitCodes.refused
  throw new CliError(exit, {
    error: answer.error,
    issues: answer.issues,
    message: messages[answer.error] ?? 'Onda refused the request.',
    ...(exit === exitCodes.signedOut ? { next: 'onda connect start <address>' } : {}),
  })
}

export async function requireVersion(address: string, since: string) {
  const health = await fetchJson(`${address}/api/health`, {}, timeoutMs)
  if (typeof health.version !== 'string') throw unreachable(`${address} is not an Onda installation.`)
  if (health.version.localeCompare(since, 'en', { numeric: true }) < 0)
    throw new CliError(exitCodes.oldInstallation, {
      error: 'old_installation',
      message: `This needs Onda ${since} or later. ${address} runs ${health.version}. Ask its operator to upgrade.`,
    })
}

/**
 * Returns a session with an access token that is still good. `rejected` is a token the installation just refused.
 * The lock makes commands that run together renew once: a refresh token works only once.
 */
function renew(address: string, rejected?: string): Promise<Session> {
  return update(async (entries: Entries) => {
    const session = entries[address]?.session
    if (!session) throw notSignedIn(entries, [address])
    const fresh = Date.parse(session.expiresAt) - Date.now() > renewBeforeMs
    if (fresh && session.accessToken !== rejected) return session
    try {
      const data = await request<{ session: Session }>(
        address,
        { method: 'POST', path: '/session/renew' },
        { body: { refreshToken: session.refreshToken }, timeout: renewTimeoutMs },
      )
      return (entries[address]!.session = data.session)
    } catch (error) {
      if (!(error instanceof CliError) || error.exit === exitCodes.unreachable) throw error
      // The address stays, or `session list` stops naming this installation and an agent picks another.
      delete entries[address]!.session
      entries[address]!.ended = true
      throw signedOut('The sign-in ended. Connect again.')
    }
  })
}

/** An operation as the signed-in member. */
export async function authorised<T>(
  address: string,
  operation: Operation,
  body?: unknown,
  timeout?: number,
): Promise<T> {
  let session = (await read())[address]?.session
  if (!session || Date.parse(session.expiresAt) - Date.now() <= renewBeforeMs) session = await renew(address)
  try {
    return await request<T>(address, operation, { token: session.accessToken, body, timeout })
  } catch (error) {
    if (!(error instanceof CliError) || error.exit !== exitCodes.signedOut) throw error
    session = await renew(address, session.accessToken)
    return request<T>(address, operation, { token: session.accessToken, body, timeout })
  }
}
