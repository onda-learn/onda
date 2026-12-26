export const exitCodes = { refused: 1, signedOut: 2, oldInstallation: 3, unreachable: 4 } as const

export type Refusal = { error: string; issues?: unknown; message: string; next?: string }

export class CliError extends Error {
  exit: number
  body: Refusal

  constructor(exit: number, body: Refusal) {
    super(body.message)
    this.exit = exit
    this.body = body
  }
}

export const usage = (message: string, next = 'onda commands') =>
  new CliError(exitCodes.refused, { error: 'usage', message, next })

export const invalid = (message: string) => new CliError(exitCodes.refused, { error: 'invalid', message })

export const unreachable = (message: string) => new CliError(exitCodes.unreachable, { error: 'unreachable', message })

export const signedOut = (message: string, next = 'onda connect start <address>') =>
  new CliError(exitCodes.signedOut, { error: 'unauthenticated', message, next })
