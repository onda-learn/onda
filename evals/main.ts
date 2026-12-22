import { evalCommand } from './command.ts'

try {
  process.exitCode = await evalCommand(process.argv.slice(2), process.env, console.log)
} catch (error) {
  console.error(`eval: ${error instanceof Error ? error.message : error}`)
  process.exitCode = 1
}
