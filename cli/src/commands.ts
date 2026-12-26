import { setTimeout as sleep } from 'node:timers/promises'
import { authorised, chooseAddress, normaliseAddress, request, requireVersion, type Operation } from './client.ts'
import { CliError, exitCodes, invalid, usage } from './errors.ts'
import { readInput } from './input.ts'
import { installSkill } from './skill.ts'
import { drop, read, update, type Pending, type Session } from './store.ts'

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
const startAgain = 'onda connect start <address>'
const collect: Operation = { method: 'POST', path: '/pairings/collect' }

/**
 * The whole run of a command that is one operation of the signed-in member. Arguments fill the {names} of the path in
 * order, and `--input` is the body.
 */
async function callOperation({ command, arguments: values, options }: Context): Promise<Outcome> {
  const { method, path } = command.operation!
  if (command.input && !options.input) throw usage(`${command.name} needs --input <file|->.`)
  const body = command.input ? await readInput(options.input!, process.stdin) : undefined
  const address = await chooseAddress(options.at, 'session')
  await requireVersion(address, command.since)
  let next = 0
  const filled = path.replace(/\{\w+\}/g, () => encodeURIComponent(values[next++]!))
  return { value: await authorised(address, { method, path: filled }, body) }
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
      return { value: found.map((command) => ({ ...command, run: undefined })) }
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
    summary: 'Name the signed-in member.',
    arguments: [],
    options: [at],
    since: '0.13.0',
    operation: { method: 'GET', path: '/session' },
    run: callOperation,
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
]
