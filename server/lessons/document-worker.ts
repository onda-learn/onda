// Runs as a thread of document-text.ts, which stops it at a limit: a small file can keep a reader busy for minutes or
// unpack to gigabytes. Node runs this file directly in the tests, so its imports are relative.
import { parentPort, workerData } from 'node:worker_threads'
import { crc32, inflateRawSync } from 'node:zlib'
import mammoth from 'mammoth'
import { getDocumentProxy } from 'unpdf'
import type { ErrorCode } from '../result.ts'

export type DocumentInput = { kind: 'pdf' | 'docx'; bytes: Uint8Array }
export type DocumentMessage = { text: string } | { refused: ErrorCode } | { done: true }

// Ample for 30,000 characters of heavily formatted Word XML.
const MAX_UNPACKED = 8 * 1024 * 1024
const MAX_ENTRIES = 1000
const MAX_PAGES = 200

class Refused extends Error {
  code: ErrorCode

  constructor(code: ErrorCode) {
    super(code)
    this.code = code
  }
}

const send = (message: DocumentMessage) => parentPort!.postMessage(message)

/**
 * The XML parts of a zip. Each is inflated here against one budget, because the sizes that a zip declares are the
 * sender's word.
 */
function unpack(zip: Buffer): Map<string, Buffer> {
  const end = zip.lastIndexOf('PK\x05\x06', undefined, 'latin1')
  if (end < 0) throw new Refused('file_unreadable')
  const count = zip.readUInt16LE(end + 10)
  if (count > MAX_ENTRIES) throw new Refused('file_too_large')
  const parts = new Map<string, Buffer>()
  let at = zip.readUInt32LE(end + 16)
  let room = MAX_UNPACKED
  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Refused('file_unreadable')
    const method = zip.readUInt16LE(at + 10)
    const size = zip.readUInt32LE(at + 20)
    const nameLength = zip.readUInt16LE(at + 28)
    const local = zip.readUInt32LE(at + 42)
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength)
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32)
    // Pictures and other binary parts hold no text.
    if (!/\.(xml|rels)$/i.test(name)) continue
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const packed = zip.subarray(start, start + size)
    if (method !== 0 && method !== 8) throw new Refused('file_unreadable')
    const data = method === 0 ? packed : inflateRawSync(packed, { maxOutputLength: room + 1 })
    room -= data.length
    if (room < 0) throw new Refused('file_too_large')
    parts.set(name, data)
  }
  return parts
}

/** A zip without compression. The reader of DOCX files gets only bytes that were unpacked within the budget. */
function repack(parts: Map<string, Buffer>): Buffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const [name, data] of parts) {
    const path = Buffer.from(name)
    const fields = Buffer.alloc(26)
    fields.writeUInt16LE(20, 0)
    fields.writeUInt16LE(0x800, 2)
    fields.writeUInt32LE(crc32(data), 10)
    fields.writeUInt32LE(data.length, 14)
    fields.writeUInt32LE(data.length, 18)
    fields.writeUInt16LE(path.length, 22)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(20, 4)
    fields.copy(entry, 6)
    entry.writeUInt32LE(offset, 42)
    central.push(entry, path)
    locals.push(Buffer.from('PK\x03\x04', 'latin1'), fields, path, data)
    offset += 30 + path.length + data.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(parts.size, 8)
  end.writeUInt16LE(parts.size, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}

async function docxText(bytes: Buffer): Promise<string> {
  const parts = unpack(bytes)
  // The package says what it is. Its main part can have any name.
  if (!parts.get('[Content_Types].xml')?.includes('wordprocessingml')) throw new Refused('unsupported_file')
  for (const [name, data] of parts) {
    // The raw text of the library drops line breaks, which would glue two words together.
    const xml = data.toString('utf8')
    const broken = xml.replace(/<w:(br|cr)\b[^<>]*\/>/g, '<w:t>\n</w:t>')
    if (broken !== xml) parts.set(name, Buffer.from(broken))
  }
  return (await mammoth.extractRawText({ buffer: repack(parts) })).value
}

// Sends each page on its own, so the caller can stop at the text limit.
async function readPdf(bytes: Uint8Array) {
  const document = await getDocumentProxy(bytes, {
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
  })
  if (document.numPages > MAX_PAGES) throw new Refused('file_too_large')
  for (let number = 1; number <= document.numPages; number++) {
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- one page at a time, to stop at the text limit
    const { items } = await (await document.getPage(number)).getTextContent()
    let text = ''
    let last: { y: number; height: number } | undefined
    for (const item of items) {
      if (!('str' in item)) continue
      if (item.str.trim()) {
        const y: number = item.transform[5]
        const height = item.height || 1
        if (last && Math.abs(last.y - y) > height / 2) {
          const gap = last.y - y
          // A wide gap, or a jump back up to a new column, starts a paragraph.
          text += gap < 0 || gap > 1.6 * Math.max(height, last.height) ? '\n\n' : '\n'
        }
        last = { y, height }
      }
      text += item.str
    }
    send({ text: `${text}\n\n` })
  }
}

const { kind, bytes } = workerData as DocumentInput
try {
  if (kind === 'pdf') await readPdf(bytes)
  else send({ text: await docxText(Buffer.from(bytes)) })
  send({ done: true })
} catch (error) {
  // Only the inflate budget throws this code.
  const tooLarge = (error as NodeJS.ErrnoException)?.code === 'ERR_BUFFER_TOO_LARGE'
  send({ refused: error instanceof Refused ? error.code : tooLarge ? 'file_too_large' : 'file_unreadable' })
}
