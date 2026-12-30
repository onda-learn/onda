import { open } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { CliError, exitCodes, unreachable } from './errors.ts'

/** What the installation answers for a new file. */
export type Upload = {
  url: string
  headers: Record<string, string>
  metadata: Record<string, string>
  chunkBytes: number
}

/** What lets an upload go on after a stop. Without it a file is sent in one try. */
export type Resume = {
  /** The upload address of an earlier run. */
  target?: string
  created: (target: string) => Promise<unknown>
  /** A new signed link for the same file, or null when the whole file has arrived. */
  renew: () => Promise<Upload | null>
  /** How many bytes storage holds. */
  held: (offset: number) => void
}

// Long enough for one chunk on a slow line.
export const uploadTimeoutMs = 300_000
const retries = 3
const firstWaitMs = 250

/** A request that storage did not accept. The status is 0 when no answer came. */
class StorageError extends CliError {
  status: number

  constructor(status: number, exit: number, error: string, message: string) {
    super(exit, { error, message })
    this.status = status
  }
}

/** One TUS 1.0 request to storage. It carries the signature only, and no message repeats it. */
async function call(
  url: URL,
  upload: Upload,
  method: string,
  headers: Record<string, string> = {},
  body?: Uint8Array<ArrayBuffer>,
) {
  const failed = (status: number, message: string) =>
    new StorageError(status, exitCodes.unreachable, 'unreachable', message)
  let response: Response
  try {
    response = await fetch(url, {
      method,
      body,
      // A redirect could carry the signature to another host.
      redirect: 'manual',
      signal: AbortSignal.timeout(uploadTimeoutMs),
      headers: { ...upload.headers, ...headers, 'tus-resumable': '1.0.0' },
    })
    await response.arrayBuffer()
  } catch {
    throw failed(0, `Cannot reach the file storage at ${url.origin}.`)
  }
  const { status } = response
  // 423: storage locks an upload while it finishes it.
  if (status >= 500 || status === 423 || (status >= 300 && status < 400))
    throw failed(status, `The file storage at ${url.origin} answered with status ${status}.`)
  if (status >= 400)
    throw new StorageError(
      status,
      exitCodes.refused,
      'upload_refused',
      status === 413
        ? 'The file storage does not accept a file this large. The person who runs Onda can raise its limit.'
        : `The file storage refused the file with status ${status}.`,
    )
  return response
}

const broken = () => unreachable('The file storage did not follow the upload protocol.')

// Only the path is taken: the signature stays on the host that was signed, also behind a proxy that misnames itself.
function onSignedHost(address: string, upload: Upload): URL {
  const named = new URL(address, upload.url)
  const target = new URL(upload.url)
  target.pathname = named.pathname
  target.search = named.search
  return target
}

async function create(size: number, upload: Upload): Promise<URL> {
  const metadata = Object.entries(upload.metadata)
    .map(([key, value]) => `${key} ${Buffer.from(value).toString('base64')}`)
    .join(',')
  const response = await call(new URL(upload.url), upload, 'POST', {
    'upload-length': String(size),
    'upload-metadata': metadata,
  })
  const location = response.headers.get('location')
  if (!location) throw broken()
  return onSignedHost(location, upload)
}

async function heldBytes(target: URL, upload: Upload, size: number): Promise<number> {
  const given = (await call(target, upload, 'HEAD')).headers.get('upload-offset')
  const offset = Number(given ?? NaN)
  if (!(Number.isInteger(offset) && offset >= 0 && offset <= size)) throw broken()
  return offset
}

/** Sends a file in chunks, reading one chunk at a time so a large file never sits in memory. */
export async function sendFile(path: string, size: number, upload: Upload, resume?: Resume): Promise<void> {
  const file = await open(path)
  try {
    const buffer = Buffer.alloc(Math.min(upload.chunkBytes, size))
    let target = resume?.target ? onSignedHost(resume.target, upload) : undefined
    // Unknown until storage is asked.
    let offset: number | undefined
    // Failures and renewals are counted until an upload gets further than any before.
    let furthest = 0
    let failures = 0
    let renewed = false
    for (;;) {
      try {
        if (!target) {
          target = await create(size, upload)
          offset = 0
          await resume?.created(target.href)
        }
        offset ??= await heldBytes(target, upload, size)
        if (offset > furthest) {
          furthest = offset
          failures = 0
          renewed = false
          resume?.held(offset)
        }
        if (offset === size) return
        const length = Math.min(buffer.length, size - offset)
        let filled = 0
        while (filled < length) {
          const { bytesRead } = await file.read(buffer, filled, length - filled, offset + filled)
          if (!bytesRead) throw unreachable(`${path} changed while it was sent. Send it again.`)
          filled += bytesRead
        }
        const response = await call(
          target,
          upload,
          'PATCH',
          { 'upload-offset': String(offset), 'content-type': 'application/offset+octet-stream' },
          buffer.subarray(0, length),
        )
        const next = Number(response.headers.get('upload-offset'))
        if (!(next > offset && next <= size)) throw broken()
        offset = next
      } catch (error) {
        if (!resume || !(error instanceof StorageError)) throw error
        const { status } = error
        if ([400, 401, 403].includes(status)) {
          if (renewed)
            throw new CliError(exitCodes.refused, {
              ...error.body,
              message: `${error.message} A new link did not help.`,
            })
          const link = await resume.renew()
          if (!link) return
          upload = link
          renewed = true
          target &&= onSignedHost(target.href, upload)
          offset = undefined
          continue
        }
        if (!target) throw error
        const gone = status === 404 || status === 410
        if (gone && offset === undefined) {
          // Storage forgot the upload, because it is old or because it was complete. Only the new link tells which.
          const link = await resume.renew()
          if (!link) return
          upload = link
          target = undefined
          continue
        }
        if (!(gone || status === 0 || status === 409 || status === 423 || status >= 500)) throw error
        if (failures === retries) throw unreachable(error.message)
        await sleep(firstWaitMs * 2 ** failures++)
        offset = undefined
      }
    }
  } finally {
    await file.close()
  }
}
