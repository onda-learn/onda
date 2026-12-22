import type { z } from 'zod'

export type JobDef<S extends z.ZodType = z.ZodType> = {
  name: string
  schema: S
  retryLimit: number
  // Parses first, so a payload that fails its schema never reaches the handler.
  run: (payload: unknown) => Promise<void>
}

export function defineJob<S extends z.ZodType>(
  name: string,
  schema: S,
  handler: (payload: z.output<S>) => Promise<void>,
  retryLimit: number,
): JobDef<S> {
  return { name, schema, retryLimit, run: async (payload) => handler(schema.parse(payload)) }
}
