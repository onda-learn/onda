#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { commands, type Outcome } from './commands.ts'
import { CliError, exitCodes, usage } from './errors.ts'

async function main(argv: string[]): Promise<Outcome> {
  const command =
    commands.find((c) => c.name === argv.slice(0, 2).join(' ')) ?? commands.find((c) => c.name === argv[0])
  if (!command) throw usage(argv.length ? `Unknown command: ${argv.slice(0, 2).join(' ')}.` : 'Name a command.')

  let parsed
  try {
    parsed = parseArgs({
      args: argv.slice(command.name.split(' ').length),
      allowPositionals: true,
      options: Object.fromEntries(
        [...command.options.map((o) => o.name), ...(command.input ? ['input'] : [])].map((name) => [
          name,
          { type: 'string' as const },
        ]),
      ),
    })
  } catch (error) {
    throw usage((error as Error).message)
  }
  const required = command.arguments.filter((a) => a.required).length
  const given = parsed.positionals.length
  if (given < required || given > command.arguments.length)
    throw usage(`Usage: onda ${[command.name, ...command.arguments.map((a) => `<${a.name}>`)].join(' ')}`)

  return command.run({
    command,
    arguments: parsed.positionals,
    options: parsed.values as Record<string, string | undefined>,
  })
}

function print(value: unknown, exit: number, note?: string) {
  if (note) process.stderr.write(`${note}\n`)
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`)
  process.exitCode = exit
}

try {
  const { value, exit = 0, note } = await main(process.argv.slice(2))
  print(value, exit, note)
} catch (error) {
  if (error instanceof CliError) print(error.body, error.exit, error.message)
  else {
    const message = `The tool failed: ${(error as Error).message}`
    print({ error: 'failed', message }, exitCodes.refused, message)
  }
}
