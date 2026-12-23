import { execFileSync } from 'node:child_process'

export type Stack = { url: string; publishableKey: string; secretKey: string; dbUrl: string }

// CI and contributors may set the variables; otherwise ask the running local stack.
export function localStack(): Stack {
  const e = process.env
  if (e.SUPABASE_URL && e.SUPABASE_PUBLISHABLE_KEY && e.SUPABASE_SECRET_KEY && e.DATABASE_URL) {
    return {
      url: e.SUPABASE_URL,
      publishableKey: e.SUPABASE_PUBLISHABLE_KEY,
      secretKey: e.SUPABASE_SECRET_KEY,
      dbUrl: e.DATABASE_URL,
    }
  }
  const out = execFileSync('node_modules/.bin/supabase', ['status', '-o', 'env'], { encoding: 'utf8' })
  const vars = Object.fromEntries(
    out.split('\n').flatMap((l) => {
      const m = /^([A-Z_]+)="?(.*?)"?$/.exec(l.trim())
      return m ? [[m[1], m[2]]] : []
    }),
  )
  return { url: vars.API_URL!, publishableKey: vars.PUBLISHABLE_KEY!, secretKey: vars.SECRET_KEY!, dbUrl: vars.DB_URL! }
}
