import { createHash, randomUUID } from 'node:crypto'
import type { Stats } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { hostname } from 'node:os'
import { basename, extname, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { focusApp, openBrowser } from './browser.ts'
import { authorised, chooseAddress, normaliseAddress, request, requireVersion, type Operation } from './client.ts'
import { deviceName } from './device.ts'
import { CliError, exitCodes, invalid, unreachable, usage } from './errors.ts'
import { readInput } from './input.ts'
import { installSkill } from './skill.ts'
import { drop, read, signOut, store, update, type Entry, type Pending, type Session } from './store.ts'
import { sendFile, uploadTimeoutMs, type Upload } from './upload.ts'

export type Context = {
  command: Command
  arguments: string[]
  options: Record<string, string | undefined>
}

export type Outcome = { value: unknown; exit?: number; note?: string }

export type Command = {
  name: string
  summary: string
  arguments: { name: string; required: boolean; summary: string }[]
  options: { name: string; value: string; summary: string }[]
  /** `since` names the input fields that need a newer installation than the command does. */
  input?: { description: string; example: unknown; since?: Record<string, string> }
  since: string
  operation?: Operation
  run: (context: Context) => Promise<Outcome>
}

const at = { name: 'at', value: 'address', summary: 'The installation. Not needed when only one is stored.' }
const input = {
  name: 'input',
  value: 'file|-',
  summary:
    'A JSON file, or - for standard input. {"$file": "path"} in it stands for the text of a file. A .pdf or .docx file is sent to the installation, which answers with its text. The path starts at the folder of the JSON file, or at the current folder with -.',
}
const search = { name: 'search', value: 'text', summary: 'Only the items that match this text.' }
const cursor = { name: 'cursor', value: 'cursor', summary: 'The next value of the page before.' }
const lesson = { name: 'id', required: true, summary: 'The id of the lesson.' }
const course = { name: 'id', required: true, summary: 'The id of the course.' }
const courseMember = [course, { name: 'member', required: true, summary: 'The id of the member.' }]
const note = { name: 'note', value: 'text', summary: 'Required. The reason, at most 500 characters.' }
const version = {
  name: 'version',
  value: 'n',
  summary: 'Required. The version that lesson show gave you, so that you decide on what you read.',
}
const startAgain = 'onda connect start <address>'
const collect: Operation = { method: 'POST', path: '/pairings/collect' }

async function signedIn({ command, options }: Context): Promise<string> {
  const address = await chooseAddress(options.at, 'session')
  await requireVersion(address, command.since)
  return address
}

const fillPath = (path: string, values: string[]) => {
  let next = 0
  return path.replace(/\{\w+\}/g, () => encodeURIComponent(values[next++]!))
}

// The first version that reads the text out of a file.
const documentsSince = '0.19.0'
// Above this a host may refuse the request with an answer that is not Onda's.
const maxDocumentBytes = 4 * 1024 * 1024

async function documentText(context: Context, path: string): Promise<string> {
  const info = await stat(path).catch(() => null)
  if (!info?.isFile()) throw invalid(`Cannot read ${path}.`)
  if (info.size > maxDocumentBytes) throw invalid(`${path} is larger than 4 MB.`)
  const address = await signedIn(context)
  await requireVersion(address, documentsSince)
  // An address lands in access logs, so it carries the kind of the file and not its name.
  const operation: Operation = { method: 'POST', path: `/documents/text?name=file${extname(path).toLowerCase()}` }
  try {
    return (await authorised<{ text: string }>(address, operation, await readFile(path), uploadTimeoutMs)).text
  } catch (error) {
    if (!(error instanceof CliError)) throw error
    throw new CliError(error.exit, { ...error.body, message: `${basename(path)}: ${error.message}` })
  }
}

const inputOf = (context: Context) =>
  readInput(context.options.input!, process.stdin, (path) => documentText(context, path))

/**
 * The whole run of a command that is one operation of the signed-in member. Arguments fill the {names} of the path in
 * order, `--input` is the body, and `--search` and `--cursor` are the query.
 */
async function callOperation(context: Context): Promise<Outcome> {
  const { command, arguments: values, options } = context
  const { method, path } = command.operation!
  if (command.input && !options.input) throw usage(`${command.name} needs --input <file|->.`)
  const body = command.input ? await inputOf(context) : method === 'POST' ? {} : undefined
  const address = await signedIn(context)
  for (const [field, since] of Object.entries(command.input?.since ?? {}))
    if (typeof body === 'object' && body !== null && field in body) await requireVersion(address, since)
  const filled = fillPath(path, values)
  const query = new URLSearchParams()
  for (const name of ['search', 'cursor']) if (options[name] !== undefined) query.set(name, options[name])
  return { value: await authorised(address, { method, path: query.size ? `${filled}?${query}` : filled }, body) }
}

// The options go in the body, never the address: a search may be a member's email, which must stay out of server logs.
const sendOption =
  (...names: string[]) =>
  async (context: Context): Promise<Outcome> => {
    const { command, arguments: values, options } = context
    const body: Record<string, string | number> = {}
    for (const name of names) {
      const value = options[name]
      if (!value)
        throw usage(`${command.name} needs --${name} <${command.options.find((o) => o.name === name)!.value}>.`)
      if (name !== version.name) body[name] = value
      else if (/^[1-9]\d*$/.test(value)) body[name] = Number(value)
      else throw usage(`${command.name} needs --${name} to be a positive whole number.`)
    }
    const address = await signedIn(context)
    const { method, path } = command.operation!
    return { value: await authorised(address, { method, path: fillPath(path, values) }, body) }
  }

// The id is made here, so a repeat after a lost answer names the same lesson and cannot create a second one.
async function create(context: Context): Promise<Outcome> {
  const { command, options } = context
  const given = options.input ? await inputOf(context) : {}
  if (typeof given !== 'object' || given === null || Array.isArray(given)) throw invalid('The input is not an object.')
  const body = { id: randomUUID(), ...given }
  const address = await signedIn(context)
  try {
    return { value: await authorised(address, command.operation!, body) }
  } catch (error) {
    if (!(error instanceof CliError) || error.exit !== exitCodes.unreachable) throw error
    throw new CliError(error.exit, {
      ...error.body,
      message: `${error.message} The ${command.name.split(' ')[0]} may exist. Repeat with the same id, so that no second one is made.`,
      next: `onda ${command.name} --input - with ${JSON.stringify(body)}`,
    })
  }
}

const pictures = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }
const purposes: Record<string, Record<string, string>> = {
  slide_image: pictures,
  course_cover: pictures,
  video: { '.mp4': 'video/mp4' },
}
const maxVideoBytes = 500 * 1024 * 1024
// Storage has forgotten an upload by then.
const keptMs = 2 * 86_400_000

type NewFile = { purpose: string; filename: string; mediaType: string; sizeBytes: number }
type Signed = { id: string; upload: Upload }
/** An upload that stopped. The signature in `upload` is a secret. */
type Unfinished = Signed & { target?: string; savedAt: number }

const uploads = store<Record<string, Unfinished>>('uploads')

const changeUploads = <T>(change: (entries: Record<string, Unfinished>) => T) =>
  uploads.update((entries) => {
    for (const [key, { savedAt }] of Object.entries(entries)) if (Date.now() - savedAt > keptMs) delete entries[key]
    return change(entries)
  })

// An upload belongs to the member who started it.
const forgetUploads = (address: string) =>
  changeUploads((entries) => {
    for (const key of Object.keys(entries)) if (JSON.parse(key)[0] === address) delete entries[key]
  })

const verify = (address: string, id: string) =>
  authorised(address, { method: 'POST', path: `/files/${encodeURIComponent(id)}/verify` }, {})

// A recorder that still writes passes the server's check with a cut file.
async function unchanged(path: string, start: Stats) {
  const now = await stat(path).catch(() => null)
  if (now?.size !== start.size || now.mtimeMs !== start.mtimeMs)
    throw invalid(`${path} changed while it was sent. Send it again when it no longer changes.`)
}

/** The installation no longer has the file of a stored upload. */
class Stale {
  refusal: CliError

  constructor(refusal: CliError) {
    this.refusal = refusal
  }
}

/** Sends a video so that the same command can finish it after a stop. */
async function sendVideo(address: string, path: string, start: Stats, file: NewFile, operation: Operation) {
  const key = JSON.stringify([address, path, start.size, Math.floor(start.mtimeMs)])
  let entry = await changeUploads((entries) => entries[key])
  const save = (change: Partial<Unfinished>) => {
    const next = Object.assign(entry!, change)
    return changeUploads((entries) => void (entries[key] = next))
  }
  if (!entry) {
    const made = await authorised<Signed>(address, operation, file)
    // Another first run may have stored its upload meanwhile: both then send the same file.
    entry = await changeUploads((entries) => (entries[key] ??= { ...made, savedAt: Date.now() }))
  }
  const { id } = entry
  const forgetUpload = () =>
    changeUploads((entries) => {
      if (entries[key]?.id === id) delete entries[key]
    })

  let printed = 0
  await sendFile(path, file.sizeBytes, entry.upload, {
    target: entry.target,
    created: (target) => save({ target, savedAt: Date.now() }),
    renew: async () => {
      try {
        const link: Operation = { method: 'POST', path: `/files/${encodeURIComponent(id)}/link` }
        const { upload } = await authorised<Signed>(address, link, {})
        await save({ upload })
        return upload
      } catch (error) {
        if (!(error instanceof CliError)) throw error
        if (error.body.error === 'conflict') return null
        if (error.body.error !== 'not_found') throw error
        await forgetUpload()
        throw new Stale(error)
      }
    },
    held: (offset) => {
      const tenths = Math.floor((offset * 10) / file.sizeBytes)
      if (tenths <= printed) return
      printed = tenths
      process.stderr.write(`Sent ${tenths * 10}%.\n`)
    },
  })

  try {
    await unchanged(path, start)
    const value = await verify(address, id)
    await forgetUpload()
    return value
  } catch (error) {
    if (!(error instanceof CliError) || !['not_found', 'invalid'].includes(error.body.error)) throw error
    await forgetUpload()
    throw error.body.error === 'not_found' ? new Stale(error) : error
  }
}

async function fileSend(context: Context): Promise<Outcome> {
  const { command, arguments: values, options } = context
  const path = resolve(values[0]!)
  const purpose = options.for
  if (!purpose) throw usage(`${command.name} needs --for <purpose>.`)
  if (!Object.hasOwn(purposes, purpose)) throw usage(`--for takes ${Object.keys(purposes).join(', ')}.`)
  const mediaTypes = purposes[purpose]!
  const mediaType = mediaTypes[extname(path).toLowerCase()]
  if (!mediaType) throw invalid(`For ${purpose}, send a file that ends in ${Object.keys(mediaTypes).join(', ')}.`)
  const found = await stat(path).catch(() => null)
  if (!found?.isFile()) throw invalid(`Cannot read ${path}.`)
  const video = purpose === 'video'
  if (video && found.size > maxVideoBytes) throw invalid('A video may have at most 500 MB.')
  const address = await signedIn(context)
  const file = { purpose, filename: basename(path), mediaType, sizeBytes: found.size }

  if (!video) {
    const { id, upload } = await authorised<Signed>(address, command.operation!, file)
    await sendFile(path, found.size, upload)
    await unchanged(path, found)
    return { value: await verify(address, id) }
  }

  try {
    try {
      return { value: await sendVideo(address, path, found, file, command.operation!) }
    } catch (error) {
      if (!(error instanceof Stale)) throw error
      // Once only: the second try starts with a new file.
      return { value: await sendVideo(address, path, found, file, command.operation!) }
    }
  } catch (error) {
    if (error instanceof Stale) throw error.refusal
    if (!(error instanceof CliError) || error.exit !== exitCodes.unreachable) throw error
    throw new CliError(error.exit, {
      ...error.body,
      message: `${error.message} Run the same command again to send the rest.`,
      next: 'Run the same command again.',
    })
  }
}

// Only while the entry still holds this secret: a later start must not lose its own.
const forget = (address: string, secret: string) =>
  update((entries) => {
    if (entries[address]?.pending?.secret === secret) drop(entries, address, 'pending')
  })

const expired = () =>
  new CliError(exitCodes.refused, {
    error: 'not_found',
    message: 'The code expired or was already used. Start again.',
    next: startAgain,
  })

// A pairing abandoned for another address would make a bare finish ambiguous.
const finishAt = (address: string) => `onda connect finish --at ${address}`

async function startPairing(address: string, operation: Operation) {
  const start = (body: object) => request<Pending & { code: string; path: string }>(address, operation, { body })
  try {
    return await start({ device: deviceName(hostname(), process.platform) })
  } catch (error) {
    // An older installation accepts only an empty body.
    if (!(error instanceof CliError) || error.body.error !== 'invalid') throw error
    return start({})
  }
}

function waitSeconds(value: string, max: number) {
  const wait = Number(value)
  if (!(wait >= 0 && wait <= max)) throw usage(`--wait takes 0 to ${max} seconds.`)
  return wait
}

async function connectStart({ command, arguments: [given], options }: Context): Promise<Outcome> {
  // Only a person at a terminal waits unasked: an agent must read the code before it can pass it on.
  const unasked = process.stdout.isTTY ? Infinity : 0
  const wait = options.wait === undefined ? unasked : waitSeconds(options.wait, 600)
  const address = normaliseAddress(given!)
  await requireVersion(address, command.since)
  const pairing = await startPairing(address, command.operation!)
  const { secret, expiresAt, pollSeconds } = pairing
  // A server answer must not send the member to another site or to a file.
  const url = URL.parse(pairing.path, address)
  if (url?.origin !== address) throw unreachable(`${address} did not answer as a working Onda installation.`)
  const page = url.href
  await update((entries) => {
    entries[address] = { ...entries[address], pending: { secret, expiresAt, pollSeconds } }
  })
  const note = (await openBrowser(page))
    ? `Opening ${page} in your browser. If nothing opens, copy that address. Sign in and enter ${pairing.code}.`
    : `Open ${page}, sign in and enter ${pairing.code}.`
  if (!wait) return { value: { code: pairing.code, page, expiresAt, next: finishAt(address) }, note }
  process.stderr.write(
    `${note}\nWaiting for you to confirm. If you stop this with Ctrl+C, run ${finishAt(address)} afterwards.\n`,
  )
  return collectSession(address, { secret, expiresAt, pollSeconds }, wait)
}

async function connectFinish({ command, options }: Context): Promise<Outcome> {
  const wait = options.wait === undefined ? 90 : waitSeconds(options.wait, 90)
  const address = await chooseAddress(options.at, 'pending')
  const pending = (await read())[address]!.pending!
  if (Date.parse(pending.expiresAt) <= Date.now()) {
    await forget(address, pending.secret)
    throw expired()
  }
  await requireVersion(address, command.since)
  return collectSession(address, pending, wait)
}

const digest = (secret: string) => createHash('sha256').update(secret).digest('hex')

async function connected(address: string): Promise<Outcome> {
  const who = await authorised<{ member: unknown; version: string }>(address, { method: 'GET', path: '/session' })
  await focusApp()
  return { value: { status: 'connected', member: who.member, version: who.version, address } }
}

/** The code is spent. Another command of this machine may have collected the session. */
async function spent(address: string, secret: string) {
  const entry = (await read())[address]
  if (entry?.session && entry.collectedWith === digest(secret)) return connected(address)
  await forget(address, secret)
  throw expired()
}

/** Asks until the member answers, the code expires or `wait` seconds pass. */
async function collectSession(address: string, pending: Pending, wait: number): Promise<Outcome> {
  const { secret, expiresAt, pollSeconds } = pending
  const until = Date.now() + wait * 1000
  for (;;) {
    if (Date.parse(expiresAt) <= Date.now()) return spent(address, secret)
    let answer: { status: 'waiting' | 'declined' | 'connected'; session?: Session } | undefined
    let lost: CliError | undefined
    try {
      answer = await request(address, collect, { body: { secret } })
    } catch (error) {
      if (!(error instanceof CliError)) throw error
      if (error.body.error === 'not_found') return spent(address, secret)
      // A dropped connection says nothing about the code, so the wait goes on.
      if (error.exit !== exitCodes.unreachable) throw error
      lost = error
    }
    if (answer?.status === 'connected') {
      // Stored before anything else can fail: the installation returns a session once.
      await update((entries) => {
        entries[address] = { session: answer.session, collectedWith: digest(secret) }
      })
      await forgetUploads(address)
      return connected(address)
    }
    if (answer?.status === 'declined') {
      await forget(address, secret)
      return {
        value: { status: 'declined', address, next: startAgain },
        exit: exitCodes.refused,
        note: 'The member declined the code.',
      }
    }
    if (Date.now() + pollSeconds * 1000 > until) {
      if (lost) throw new CliError(lost.exit, { ...lost.body, next: finishAt(address) })
      return {
        value: { status: 'waiting', address, next: finishAt(address) },
        note: 'Still waiting for the code to be confirmed.',
      }
    }
    await sleep(pollSeconds * 1000)
  }
}

async function sessionEnd({ command, options }: Context): Promise<Outcome> {
  const named = options.at && normaliseAddress(options.at)
  const removed =
    named &&
    (await update((entries) => {
      if (!entries[named] || entries[named].session) return false
      signOut(entries, named)
      return !entries[named]
    }))
  if (removed) {
    await forgetUploads(named)
    return { value: { status: 'signed_out', address: named } }
  }
  const address = await chooseAddress(options.at, 'session')
  try {
    await requireVersion(address, command.since)
    await authorised(address, command.operation!, {})
  } catch (error) {
    if (!(error instanceof CliError) || error.exit === exitCodes.signedOut) throw error
    throw new CliError(exitCodes.unreachable, {
      error: error.body.error,
      message: `The sign-in is removed from this machine, but ${address} could not be told. ${error.message}`,
    })
  } finally {
    await update((entries) => signOut(entries, address))
    await forgetUploads(address)
  }
  return { value: { status: 'signed_out', address } }
}

async function connection(address: string, { session, pending }: Entry, operation: Operation) {
  if (session) {
    try {
      return { ...(await authorised<object>(address, operation)), address, status: 'connected' }
    } catch (error) {
      if (!(error instanceof CliError)) throw error
      // One bad installation must not hide the others.
      if (error.exit !== exitCodes.signedOut) return { address, status: error.body.error, message: error.message }
    }
  }
  return pending && Date.parse(pending.expiresAt) > Date.now()
    ? { address, status: 'waiting', next: finishAt(address) }
    : { address, status: 'signed_out', next: `onda connect start ${address}` }
}

export const commands: Command[] = [
  {
    name: 'commands',
    summary: 'List the commands.',
    arguments: [{ name: 'noun', required: false, summary: 'Only the commands of this noun.' }],
    options: [],
    since: '0.13.0',
    run: async ({ arguments: [noun] }) => {
      const found = commands.filter((c) => !noun || c.name === noun || c.name.startsWith(`${noun} `))
      if (!found.length) throw invalid(`No command starts with ${noun}.`)
      return {
        value: found.map((command) => ({
          ...command,
          options: command.input ? [...command.options, input] : command.options,
          run: undefined,
        })),
      }
    },
  },
  {
    name: 'connect start',
    summary: 'Get a code that the member enters in Onda.',
    arguments: [{ name: 'address', required: true, summary: 'The address of the installation.' }],
    options: [
      {
        name: 'wait',
        value: 'seconds',
        summary: 'How long to wait, 0 to 600. By default until the code expires in a terminal, else 0.',
      },
    ],
    since: '0.13.0',
    operation: { method: 'POST', path: '/pairings' },
    run: connectStart,
  },
  {
    name: 'connect finish',
    summary: 'Wait for the member to confirm the code, then sign in.',
    arguments: [],
    options: [at, { name: 'wait', value: 'seconds', summary: 'How long to wait, at most and by default 90.' }],
    since: '0.13.0',
    operation: collect,
    run: connectFinish,
  },
  {
    name: 'session list',
    summary: 'Name every stored connection: the installation, the member and the status.',
    arguments: [],
    options: [],
    since: '0.13.0',
    operation: { method: 'GET', path: '/session' },
    run: async ({ command }) => ({
      value: await Promise.all(
        Object.entries(await read()).map(([address, entry]) => connection(address, entry, command.operation!)),
      ),
    }),
  },
  {
    name: 'session show',
    summary: 'Name the signed-in member and the installation.',
    arguments: [],
    options: [at],
    since: '0.13.0',
    operation: { method: 'GET', path: '/session' },
    run: async (context) => {
      const { value } = await callOperation(context)
      return { value: { ...(value as object), address: await chooseAddress(context.options.at, 'session') } }
    },
  },
  {
    name: 'session end',
    summary: 'Sign the tool out.',
    arguments: [],
    options: [at],
    since: '0.13.0',
    operation: { method: 'POST', path: '/session/end' },
    run: sessionEnd,
  },
  {
    name: 'skill install',
    summary: 'Put the Onda skill where agents look for it.',
    arguments: [],
    options: [{ name: 'dir', value: 'folder', summary: 'Write only <folder>/onda.' }],
    since: '0.13.0',
    run: async ({ options }) => ({ value: { installed: installSkill({ dir: options.dir }) } }),
  },
  {
    name: 'lesson create',
    summary: 'Start an empty draft.',
    arguments: [],
    options: [at],
    input: {
      description: 'Optional. The language, and the id of an earlier try when you repeat it.',
      example: { language: 'en' },
    },
    since: '0.13.0',
    operation: { method: 'POST', path: '/lessons' },
    run: create,
  },
  {
    name: 'lesson list',
    summary: 'List the lessons you wrote.',
    arguments: [],
    options: [at, search, cursor],
    since: '0.13.0',
    operation: { method: 'GET', path: '/lessons' },
    run: callOperation,
  },
  {
    name: 'lesson show',
    summary: 'Read every part of a lesson you wrote, or for an admin of any lesson that its author sent.',
    arguments: [lesson],
    options: [at],
    since: '0.13.0',
    operation: { method: 'GET', path: '/lessons/{id}' },
    run: callOperation,
  },
  {
    name: 'lesson save',
    summary: 'Save parts of a draft, and name what it still lacks.',
    arguments: [lesson],
    options: [at],
    input: {
      description: [
        'The version you read and any part to change. A list replaces the whole list. Keep the id of each item.',
        'Slide layouts and their fields: title (title, subtitle?), points (title, points: 1 to 5),',
        'image (image, title?, caption?), quote (quote, attribution?), steps (title, steps: 2 to 5),',
        'comparison (title?, left and right: each a label and points: 1 to 4). Any slide takes an image.',
        'References are background that Mây answers learners from, so learners can get their content.',
        'Keep private source text in notes.',
        'A learner finishes the lesson without an activity that is optional: true (Onda 0.20.0 or later).',
      ].join(' '),
      example: {
        version: 1,
        title: 'Ask open questions',
        goal: 'Ask a question that opens a talk.',
        language: 'en',
        activities: [
          {
            kind: 'video',
            source: { link: 'https://youtu.be/dQw4w9WgXcQ' },
            transcript: { $file: 'intro.srt' },
            captions: [{ language: 'vi', text: { $file: 'intro.vi.srt' } }],
          },
          {
            kind: 'slides',
            optional: true,
            slides: [
              { layout: 'points', title: 'Open', points: ['Start with how'], image: { fileId: 'uuid', alt: '…' } },
            ],
          },
          {
            kind: 'quiz',
            questionsShown: 1,
            questions: [
              {
                prompt: 'Which is open?',
                choices: [
                  { text: 'How did it go?', explanation: 'It invites a story.', correct: true },
                  { text: 'Did it go well?', explanation: 'Yes or no ends it.', correct: false },
                ],
              },
            ],
          },
        ],
        flashcards: [{ front: 'Open question', back: 'One that needs more than yes or no' }],
        notes: [{ text: 'Source: the author.' }],
        references: [{ title: 'Why Wednesday is three', text: { $file: 'background.pdf' } }],
      },
      since: { references: documentsSince },
    },
    since: '0.13.0',
    operation: { method: 'PUT', path: '/lessons/{id}' },
    run: callOperation,
  },
  {
    name: 'lesson share',
    summary: 'Share a draft that meets every publication rule.',
    arguments: [lesson],
    options: [at],
    since: '0.13.0',
    operation: { method: 'POST', path: '/lessons/{id}/share' },
    run: callOperation,
  },
  {
    name: 'lesson update',
    summary:
      'Start an update of a lesson you shared or published, or read the one you started. The answer is a draft: save and share it by its own id, or delete it to drop it.',
    arguments: [lesson],
    options: [at],
    since: '0.17.0',
    operation: { method: 'POST', path: '/lessons/{id}/update' },
    run: callOperation,
  },
  {
    name: 'lesson delete',
    summary: 'Delete a draft.',
    arguments: [lesson],
    options: [at],
    since: '0.13.0',
    operation: { method: 'DELETE', path: '/lessons/{id}' },
    run: callOperation,
  },
  {
    name: 'lesson remove',
    summary: 'Remove a lesson you shared, or for an admin any shared or published lesson. Onda cannot bring it back.',
    arguments: [lesson],
    options: [at],
    since: '0.21.0',
    operation: { method: 'POST', path: '/lessons/{id}/remove' },
    run: callOperation,
  },
  {
    name: 'lesson copy',
    summary: 'Copy a lesson you shared or published into a new draft.',
    arguments: [lesson],
    options: [at],
    since: '0.21.0',
    operation: { method: 'POST', path: '/lessons/{id}/copy' },
    run: callOperation,
  },
  {
    name: 'lesson reviews',
    summary: 'For an admin: list the lessons and updates that wait for review, the oldest first.',
    arguments: [],
    options: [at],
    since: '0.21.0',
    operation: { method: 'GET', path: '/reviews' },
    run: callOperation,
  },
  {
    name: 'lesson approve',
    summary: 'For an admin: publish a lesson that waits for review, or let its update take effect.',
    arguments: [lesson],
    options: [at, version],
    since: '0.21.0',
    operation: { method: 'POST', path: '/lessons/{id}/approve' },
    run: sendOption('version'),
  },
  {
    name: 'lesson decline',
    summary: 'For an admin: decline a lesson or an update that waits for review.',
    arguments: [lesson],
    options: [at, version, note],
    since: '0.21.0',
    operation: { method: 'POST', path: '/lessons/{id}/decline' },
    run: sendOption('version', 'note'),
  },
  {
    name: 'lesson placeable',
    summary: 'List the lessons you may place in a course.',
    arguments: [],
    options: [at, search, cursor],
    since: '0.13.0',
    operation: { method: 'GET', path: '/lessons/placeable' },
    run: callOperation,
  },
  {
    name: 'course list',
    summary: 'List the courses you can read.',
    arguments: [],
    options: [at, search, cursor],
    since: '0.13.0',
    operation: { method: 'GET', path: '/courses' },
    run: callOperation,
  },
  {
    name: 'course show',
    summary: 'Read a course, its lectures and their lessons.',
    arguments: [course],
    options: [at],
    since: '0.13.0',
    operation: { method: 'GET', path: '/courses/{id}' },
    run: callOperation,
  },
  {
    name: 'course create',
    summary: 'Start a draft course.',
    arguments: [],
    options: [at],
    input: {
      description:
        'A title. Optional: description, theme (islands, mountains or space), and the id of an earlier try when you repeat it.',
      example: { title: 'Selling in the shop', description: 'For new staff.', theme: 'islands' },
    },
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses' },
    run: create,
  },
  {
    name: 'course save',
    summary: 'Change the title, description, theme, cover or course quiz.',
    arguments: [course],
    options: [at],
    input: {
      description: [
        'Any part to change.',
        'theme: islands, mountains or space.',
        'cover: {"illustration": key}, {"file": id from file send --for course_cover}, or null for no cover.',
        'The keys: palm, falls, beacon, sailboat, arch, seaplane, surfboard, pier, camp, cabin, summit, backpack,',
        'cable-car, bridge, compass, aurora, saturn, earth, mars, rocket, satellite, comet, rover, galaxy.',
      ].join(' '),
      example: {
        title: 'Selling in the shop',
        description: 'For new staff.',
        theme: 'mountains',
        cover: { illustration: 'summit' },
        quiz: true,
      },
    },
    since: '0.13.0',
    operation: { method: 'PATCH', path: '/courses/{id}' },
    run: callOperation,
  },
  {
    name: 'course arrange',
    summary: 'Set the lectures of a course and the lessons in each.',
    arguments: [course],
    options: [at],
    input: {
      description:
        'Every lecture, in order. Keep the id of each one you read; a lecture without an id is new. A lecture or lesson that you leave out leaves the course.',
      example: { lectures: [{ title: 'First steps', lessons: ['lesson id'] }] },
    },
    since: '0.13.0',
    operation: { method: 'PUT', path: '/courses/{id}/arrangement' },
    run: callOperation,
  },
  {
    name: 'course publish',
    summary: 'Publish a draft or unpublished course.',
    arguments: [course],
    options: [at],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/publish' },
    run: callOperation,
  },
  {
    name: 'course unpublish',
    summary: 'Unpublish a published course.',
    arguments: [course],
    options: [at],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/unpublish' },
    run: callOperation,
  },
  {
    name: 'course delete',
    summary: 'Delete a course. Its lessons stay.',
    arguments: [course],
    options: [at],
    since: '0.13.0',
    operation: { method: 'DELETE', path: '/courses/{id}' },
    run: callOperation,
  },
  {
    name: 'course find-member',
    summary: 'Find a member to add, by name or full email.',
    arguments: [course],
    options: [at, { ...search, summary: 'Required. A name, or a whole email.' }],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/candidates' },
    run: sendOption('search'),
  },
  {
    name: 'course members',
    summary: 'List the members added to a course.',
    arguments: [course],
    options: [at, cursor],
    since: '0.13.0',
    operation: { method: 'GET', path: '/courses/{id}/members' },
    run: callOperation,
  },
  {
    name: 'course add-member',
    summary: 'Let a member read a course.',
    arguments: courseMember,
    options: [at],
    since: '0.13.0',
    operation: { method: 'PUT', path: '/courses/{id}/members/{memberId}' },
    run: callOperation,
  },
  {
    name: 'course remove-member',
    summary: 'Take a member off a course.',
    arguments: courseMember,
    options: [at],
    since: '0.13.0',
    operation: { method: 'DELETE', path: '/courses/{id}/members/{memberId}' },
    run: callOperation,
  },
  {
    name: 'course ask-opening',
    summary: 'Ask an admin to open a course to everyone.',
    arguments: [course],
    options: [at],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/opening' },
    run: callOperation,
  },
  {
    name: 'course openings',
    summary: 'For an admin: list the courses that wait to open to everyone.',
    arguments: [],
    options: [at],
    since: '0.13.0',
    operation: { method: 'GET', path: '/openings' },
    run: callOperation,
  },
  {
    name: 'course approve',
    summary: 'For an admin: open a course to everyone, as its owner asked.',
    arguments: [course],
    options: [at],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/opening/approve' },
    run: callOperation,
  },
  {
    name: 'course decline',
    summary: 'For an admin: decline the request to open a course to everyone.',
    arguments: [course],
    options: [at, note],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/opening/decline' },
    run: sendOption('note'),
  },
  {
    name: 'course feature',
    summary: 'For an admin: feature a course.',
    arguments: [course],
    options: [at],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/feature' },
    run: callOperation,
  },
  {
    name: 'course unfeature',
    summary: 'For an admin: stop featuring a course.',
    arguments: [course],
    options: [at],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/unfeature' },
    run: callOperation,
  },
  {
    name: 'course disable',
    summary: 'For an admin: disable a published or unpublished course.',
    arguments: [course],
    options: [at, note],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/disable' },
    run: sendOption('note'),
  },
  {
    name: 'course enable',
    summary: 'For an admin: enable a disabled course. It stays unpublished.',
    arguments: [course],
    options: [at],
    since: '0.13.0',
    operation: { method: 'POST', path: '/courses/{id}/enable' },
    run: callOperation,
  },
  {
    name: 'file send',
    summary: 'Send a file and have Onda check it. Prints the id to use. A video that stopped goes on when run again.',
    arguments: [
      {
        name: 'path',
        required: true,
        summary: 'A PNG, JPEG or WebP file for a slide image or a course cover, an MP4 file for a video.',
      },
    ],
    options: [at, { name: 'for', value: 'purpose', summary: 'Required. slide_image, video or course_cover.' }],
    since: '0.13.0',
    operation: { method: 'POST', path: '/files' },
    run: fileSend,
  },
]
