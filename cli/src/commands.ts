import { randomUUID } from 'node:crypto'
import { stat } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { authorised, chooseAddress, normaliseAddress, request, requireVersion, type Operation } from './client.ts'
import { CliError, exitCodes, invalid, usage } from './errors.ts'
import { readInput } from './input.ts'
import { installSkill } from './skill.ts'
import { drop, read, update, type Pending, type Session } from './store.ts'
import { sendFile, type Upload } from './upload.ts'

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
  input?: { description: string; example: unknown }
  since: string
  operation?: Operation
  run: (context: Context) => Promise<Outcome>
}

const at = { name: 'at', value: 'address', summary: 'The installation. Not needed when only one is stored.' }
const input = {
  name: 'input',
  value: 'file|-',
  summary:
    'A JSON file, or - for standard input. {"$file": "path"} in it stands for the text of a file. The path starts at the folder of the JSON file, or at the current folder with -.',
}
const search = { name: 'search', value: 'text', summary: 'Only the items that match this text.' }
const cursor = { name: 'cursor', value: 'cursor', summary: 'The next value of the page before.' }
const lesson = { name: 'id', required: true, summary: 'The id of the lesson.' }
const startAgain = 'onda connect start <address>'
const collect: Operation = { method: 'POST', path: '/pairings/collect' }

async function signedIn({ command, options }: Context): Promise<string> {
  const address = await chooseAddress(options.at, 'session')
  await requireVersion(address, command.since)
  return address
}

/**
 * The whole run of a command that is one operation of the signed-in member. Arguments fill the {names} of the path in
 * order, `--input` is the body, and `--search` and `--cursor` are the query.
 */
async function callOperation(context: Context): Promise<Outcome> {
  const { command, arguments: values, options } = context
  const { method, path } = command.operation!
  if (command.input && !options.input) throw usage(`${command.name} needs --input <file|->.`)
  const body = command.input ? await readInput(options.input!, process.stdin) : method === 'POST' ? {} : undefined
  const address = await signedIn(context)
  let next = 0
  const filled = path.replace(/\{\w+\}/g, () => encodeURIComponent(values[next++]!))
  const query = new URLSearchParams()
  for (const name of ['search', 'cursor']) if (options[name] !== undefined) query.set(name, options[name])
  return { value: await authorised(address, { method, path: query.size ? `${filled}?${query}` : filled }, body) }
}

// The id is made here, so a repeat after a lost answer names the same lesson and cannot create a second one.
async function lessonCreate(context: Context): Promise<Outcome> {
  const { command, options } = context
  const given = options.input ? await readInput(options.input, process.stdin) : {}
  if (typeof given !== 'object' || given === null || Array.isArray(given)) throw invalid('The input is not an object.')
  const body = { id: randomUUID(), ...given }
  const address = await signedIn(context)
  try {
    return { value: await authorised(address, command.operation!, body) }
  } catch (error) {
    if (!(error instanceof CliError) || error.exit !== exitCodes.unreachable) throw error
    throw new CliError(error.exit, {
      ...error.body,
      message: `${error.message} The lesson may exist. Repeat with the same id, so that no second one is made.`,
      next: `onda lesson create --input - with ${JSON.stringify(body)}`,
    })
  }
}

const mediaTypes: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

async function fileSend(context: Context): Promise<Outcome> {
  const { command, arguments: values, options } = context
  const path = values[0]!
  if (!options.for) throw usage(`${command.name} needs --for <purpose>.`)
  const mediaType = mediaTypes[extname(path).toLowerCase()]
  if (!mediaType) throw invalid(`Send a file that ends in ${Object.keys(mediaTypes).join(', ')}.`)
  const found = await stat(path).catch(() => null)
  if (!found?.isFile()) throw invalid(`Cannot read ${path}.`)
  const address = await signedIn(context)
  const { id, upload } = await authorised<{ id: string; upload: Upload }>(address, command.operation!, {
    purpose: options.for,
    filename: basename(path),
    mediaType,
    sizeBytes: found.size,
  })
  await sendFile(path, found.size, upload)
  const verify: Operation = { method: 'POST', path: `/files/${encodeURIComponent(id)}/verify` }
  return { value: await authorised(address, verify, {}) }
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

async function connectStart({ command, arguments: [given] }: Context): Promise<Outcome> {
  const address = normaliseAddress(given!)
  await requireVersion(address, command.since)
  const pairing = await request<Pending & { code: string; path: string }>(address, command.operation!, { body: {} })
  const { secret, expiresAt, pollSeconds } = pairing
  await update((entries) => {
    entries[address] = { ...entries[address], pending: { secret, expiresAt, pollSeconds } }
  })
  const page = new URL(pairing.path, address).href
  return {
    value: { code: pairing.code, page, expiresAt, next: finishAt(address) },
    note: `Open ${page}, sign in and enter ${pairing.code}.`,
  }
}

async function connectFinish({ command, options }: Context): Promise<Outcome> {
  const wait = options.wait === undefined ? 90 : Number(options.wait)
  if (!(wait >= 0 && wait <= 90)) throw usage('--wait takes 0 to 90 seconds.')
  const address = await chooseAddress(options.at, 'pending')
  const { secret, expiresAt, pollSeconds } = (await read())[address]!.pending!
  if (Date.parse(expiresAt) <= Date.now()) {
    await forget(address, secret)
    throw expired()
  }
  await requireVersion(address, command.since)

  const until = Date.now() + wait * 1000
  for (;;) {
    let answer: { status: 'waiting' | 'declined' | 'connected'; session?: Session }
    try {
      answer = await request(address, collect, { body: { secret } })
    } catch (error) {
      if (!(error instanceof CliError) || error.body.error !== 'not_found') throw error
      await forget(address, secret)
      throw expired()
    }
    if (answer.status === 'connected') {
      // Stored before anything else can fail: the installation returns a session once.
      await update((entries) => {
        entries[address] = { session: answer.session }
      })
      const who = await authorised<{ member: unknown; version: string }>(address, { method: 'GET', path: '/session' })
      return { value: { status: 'connected', member: who.member, version: who.version, address } }
    }
    if (answer.status === 'declined') {
      await forget(address, secret)
      return {
        value: { status: 'declined', address, next: startAgain },
        exit: exitCodes.refused,
        note: 'The member declined the code.',
      }
    }
    if (Date.now() + pollSeconds * 1000 > until)
      return {
        value: { status: 'waiting', address, next: finishAt(address) },
        note: 'Still waiting for the code to be confirmed.',
      }
    await sleep(pollSeconds * 1000)
  }
}

async function sessionEnd({ command, options }: Context): Promise<Outcome> {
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
    await update((entries) => drop(entries, address, 'session'))
  }
  return { value: { status: 'signed_out', address } }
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
    options: [],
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
    run: lessonCreate,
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
    summary: 'Read every part of a lesson you wrote.',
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
      description:
        'The version you read and any part to change. A list replaces the whole list. Keep the id of each item.',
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
      },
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
    name: 'lesson delete',
    summary: 'Delete a draft.',
    arguments: [lesson],
    options: [at],
    since: '0.13.0',
    operation: { method: 'DELETE', path: '/lessons/{id}' },
    run: callOperation,
  },
  {
    name: 'file send',
    summary: 'Send a file and have Onda check it. Prints the id to use.',
    arguments: [{ name: 'path', required: true, summary: 'A PNG, JPEG or WebP file.' }],
    options: [at, { name: 'for', value: 'purpose', summary: 'Required. slide_image.' }],
    since: '0.13.0',
    operation: { method: 'POST', path: '/files' },
    run: fileSend,
  },
]
