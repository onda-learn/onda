// The plain text of an author's file (ADR-0051). The file is untrusted, is never stored and its text is never logged.
import { Worker } from 'node:worker_threads'
import type { DocumentInput, DocumentMessage } from '@/server/lessons/document-worker'
import { fail, ok, type ErrorCode, type Result } from '@/server/result'

export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024
const MAX_TEXT = 30_000
// What reading one file may hold in memory and how long it may take.
const MEMORY = 256 * 1024 * 1024
const TIME = 15_000

class Refused extends Error {
  constructor(readonly code: ErrorCode) {
    super(code)
  }
}

const clean = (text: string) =>
  text
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '')
    .replace(/\n(?:[ \t]*\n){2,}/g, '\n\n')
    .trim()

// How many files the process reads now. The route and the server action are bundled apart, so a variable of this module
// would count each on its own.
const READERS = 2
const running = ((globalThis as { ondaDocumentReaders?: { count: number } }).ondaDocumentReaders ??= { count: 0 })

// In a thread, because only that can be stopped while it works, and the server keeps answering.
// ponytail: one count for all members, so one member can hold both places for up to 15 s. Count per member if that happens.
async function inThread(input: DocumentInput, time: number): Promise<string> {
  if (running.count >= READERS) throw new Refused('unavailable')
  // The bundler adds a field to `workerData`, so it must be a plain object.
  const worker = new Worker(new URL('./document-worker.ts', import.meta.url), {
    workerData: input,
    resourceLimits: { maxOldGenerationSizeMb: MEMORY / 1024 / 1024 },
  })
  running.count++
  let deadline: NodeJS.Timeout | undefined
  let watch: NodeJS.Timeout | undefined
  try {
    return await new Promise((resolve, reject) => {
      let text = ''
      const refuse = (code: ErrorCode) => reject(new Refused(code))
      deadline = setTimeout(() => refuse('file_too_large'), time)
      // The unpacked bytes live outside the heap, which `resourceLimits` does not count.
      watch = setInterval(() => {
        worker.getHeapStatistics().then(
          (memory) => memory.external_memory > MEMORY && refuse('file_too_large'),
          // The thread has ended.
          () => {},
        )
      }, 25)
      worker.on('message', (message: DocumentMessage) => {
        if ('refused' in message) return refuse(message.refused)
        if ('text' in message) text += message.text
        if ('done' in message || clean(text).length > MAX_TEXT) resolve(text)
      })
      worker.on('error', (error: NodeJS.ErrnoException) =>
        refuse(error.code === 'ERR_WORKER_OUT_OF_MEMORY' ? 'file_too_large' : 'file_unreadable'),
      )
      worker.on('exit', () => refuse('file_unreadable'))
    })
  } finally {
    clearInterval(watch)
    clearTimeout(deadline)
    // Its memory is free only once it has ended.
    await worker.terminate()
    running.count--
  }
}

async function read(bytes: Buffer, filename: string, time: number): Promise<string> {
  const kind = /\.(pdf|docx|md|markdown|txt)$/i.exec(filename)?.[1]?.toLowerCase()
  if (!kind) throw new Refused('unsupported_file')
  const isPdf = bytes.subarray(0, 5).toString('latin1') === '%PDF-'
  const isZip = bytes.subarray(0, 4).toString('latin1') === 'PK\x03\x04'
  if (kind === 'pdf') {
    if (!isPdf) throw new Refused('unsupported_file')
    return inThread({ kind, bytes: new Uint8Array(bytes) }, time)
  }
  if (kind === 'docx') {
    // A password puts a DOCX in an older container, which starts with these bytes.
    if (bytes.subarray(0, 4).toString('hex') === 'd0cf11e0') throw new Refused('file_unreadable')
    if (!isZip) throw new Refused('unsupported_file')
    return inThread({ kind, bytes: new Uint8Array(bytes) }, time)
  }
  if (isPdf || isZip) throw new Refused('unsupported_file')
  if (bytes.includes(0)) throw new Refused('file_unreadable')
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

export async function documentText(
  bytes: Uint8Array,
  filename: string,
  time = TIME,
): Promise<Result<{ text: string }>> {
  if (bytes.length > MAX_DOCUMENT_BYTES) return fail('file_too_large')
  let text: string
  try {
    text = clean(await read(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), filename, time))
  } catch (error) {
    return fail(error instanceof Refused ? error.code : 'file_unreadable')
  }
  if (!text) return fail('file_no_text')
  // Cutting it would lose text without the author knowing.
  return text.length > MAX_TEXT ? fail('text_too_long') : ok({ text })
}
