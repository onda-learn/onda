import { chmod, mkdir, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

export type Session = { accessToken: string; refreshToken: string; expiresAt: string; endsAt: string }
export type Pending = { secret: string; expiresAt: string; pollSeconds: number }
// `collectedWith` is the hash of the pairing secret that brought the session, so a waiting command knows its own.
export type Entry = { session?: Session; pending?: Pending; collectedWith?: string }
export type Entries = Record<string, Entry>

const staleLockMs = 30_000

const folder = () => process.env.ONDA_HOME || join(homedir(), '.onda')

// Windows refuses a rename or a create for a moment while another process still holds the file.
const busy = (error: unknown) => ['EPERM', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? '')

async function write(file: string, entries: object) {
  const temporary = `${file}.${process.pid}`
  await writeFile(temporary, JSON.stringify(entries, null, 2), { mode: 0o600 })
  await chmod(temporary, 0o600)
  for (let attempt = 0; ; attempt++) {
    try {
      return await rename(temporary, file)
    } catch (error) {
      if (!busy(error) || attempt === 20) throw error
      await sleep(50)
    }
  }
}
async function lock(path: string) {
  for (;;) {
    try {
      return await (await open(path, 'wx', 0o600)).close()
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' && !busy(error)) throw error
    }
    // ponytail: two processes that find one stale lock can both take it; a lock with an owner id if that ever bites.
    const age = await stat(path).then(
      (found) => Date.now() - found.mtimeMs,
      () => 0,
    )
    if (age > staleLockMs) await rm(path, { force: true })
    else await sleep(100)
  }
}

/** One JSON file of this machine that only its user can read, with the lock that guards it. */
export function store<E extends object>(name: string) {
  const file = () => join(folder(), `${name}.json`)

  async function read(): Promise<E> {
    try {
      return JSON.parse(await readFile(file(), 'utf8'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {} as E
      throw error
    }
  }

  /** Reads the entries under the lock and writes what `change` leaves in them, also when it then fails. */
  async function update<T>(change: (entries: E) => T | Promise<T>): Promise<T> {
    await mkdir(folder(), { recursive: true, mode: 0o700 })
    await chmod(folder(), 0o700)
    const path = join(folder(), `${name}.lock`)
    await lock(path)
    try {
      const entries = await read()
      const before = JSON.stringify(entries)
      try {
        return await change(entries)
      } finally {
        if (JSON.stringify(entries) !== before) await write(file(), entries)
      }
    } finally {
      await rm(path, { force: true })
    }
  }

  return { read, update }
}

export const { read, update } = store<Entries>('sessions')

/** Signing out or ending a pairing must not lose the other half of an entry. */
export function drop(entries: Entries, address: string, key: keyof Entry) {
  delete entries[address]?.[key]
  if (!entries[address]?.session && !entries[address]?.pending) delete entries[address]
}
