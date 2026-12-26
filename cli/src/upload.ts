import { open } from 'node:fs/promises'
import { CliError, exitCodes, unreachable } from './errors.ts'

/** What the installation answers for a new file. */
export type Upload = {
  url: string
  headers: Record<string, string>
  metadata: Record<string, string>
  chunkBytes: number
}

// Long enough for one chunk on a slow line.
const timeoutMs = 300_000

/** One TUS 1.0 request to storage. It carries the signature only, and no message repeats it. */
async function call(
  url: URL,
  upload: Upload,
  method: string,
  headers: Record<string, string>,
  body?: Uint8Array<ArrayBuffer>,
) {
  let response: Response
  try {
    response = await fetch(url, {
      method,
      body,
      // A redirect could carry the signature to another host.
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { ...upload.headers, ...headers, 'tus-resumable': '1.0.0' },
    })
    await response.arrayBuffer()
  } catch {
    throw unreachable(`Cannot reach the file storage at ${url.origin}.`)
  }
  const { status } = response
  if (status >= 500 || (status >= 300 && status < 400))
    throw unreachable(`The file storage at ${url.origin} answered with status ${status}.`)
  if (status >= 400)
    throw new CliError(exitCodes.refused, {
      error: 'upload_refused',
      message:
        status === 413
          ? 'The file storage does not accept a file this large.'
          : `The file storage refused the file with status ${status}.`,
    })
  return response
}

const broken = () => unreachable('The file storage did not follow the upload protocol.')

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
  // Only the path is taken: the signature stays on the host that was signed, also behind a proxy that misnames itself.
  const named = new URL(location, upload.url)
  const target = new URL(upload.url)
  target.pathname = named.pathname
  target.search = named.search
  return target
}

/** Sends a file in chunks, reading one chunk at a time so a large file never sits in memory. */
export async function sendFile(path: string, size: number, upload: Upload): Promise<void> {
  const file = await open(path)
  try {
    const target = await create(size, upload)
    const buffer = Buffer.alloc(Math.min(upload.chunkBytes, size))
    for (let offset = 0; offset < size;) {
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
    }
  } finally {
    await file.close()
  }
}
