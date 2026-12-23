// Where this installation's Supabase is, as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (ADR-0037). Both are public by design: RLS
// protects the data. Read at run time, never at build, so one image serves any installation. A missing value stops the server
// and names the setting. Relative-import friendly: the worker runs this file without Next.
export type SupabaseSettings = { url: string; publishableKey: string }

export function supabaseSettings(env: Record<string, string | undefined> = process.env): SupabaseSettings {
  const url = env.SUPABASE_URL
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY
  if (!url) throw new Error('SUPABASE_URL is not set. Set it to the Supabase API address.')
  if (!publishableKey) throw new Error('SUPABASE_PUBLISHABLE_KEY is not set. Set it to the Supabase publishable key.')
  return { url, publishableKey }
}
