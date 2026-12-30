import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { text } from 'node:stream/consumers'
import { invalid } from './errors.ts'

async function load(path: string) {
  try {
    return await readFile(path, 'utf8')
  } catch {
    throw invalid(`Cannot read ${path}.`)
  }
}

/** The text of a PDF or DOCX file, which only the installation can read out. */
export type Extract = (path: string) => Promise<string>

async function fill(value: unknown, folder: string, extract: Extract): Promise<unknown> {
  if (Array.isArray(value)) return Promise.all(value.map((item) => fill(item, folder, extract)))
  if (typeof value !== 'object' || value === null) return value
  const entries = Object.entries(value)
  if (entries.length === 1 && entries[0]![0] === '$file' && typeof entries[0]![1] === 'string') {
    const path = resolve(folder, entries[0]![1])
    return /\.(pdf|docx)$/i.test(path) ? extract(path) : load(path)
  }
  return Object.fromEntries(
    await Promise.all(entries.map(async ([key, item]) => [key, await fill(item, folder, extract)])),
  )
}

/**
 * The JSON body of `--input`, with each {"$file": "path"} replaced by the text of that file, so an agent never has to
 * copy a long text into JSON.
 */
export async function readInput(
  source: string,
  stdin: NodeJS.ReadableStream,
  extract: Extract,
  cwd = process.cwd(),
): Promise<unknown> {
  const raw = source === '-' ? await text(stdin) : await load(resolve(cwd, source))
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw invalid('The input is not JSON.')
  }
  return fill(value, source === '-' ? cwd : dirname(resolve(cwd, source)), extract)
}
