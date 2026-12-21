import { execFileSync } from 'node:child_process'

export type Stack = { url: string; anonKey: string; serviceKey: string; dbUrl: string }

// CI and contributors may set the variables; otherwise ask the running local stack.
export function localStack(): Stack {
  const e = process.env
  if (e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_ANON_KEY && e.SUPABASE_SERVICE_ROLE_KEY && e.DATABASE_URL) {
    return { url: e.NEXT_PUBLIC_SUPABASE_URL, anonKey: e.NEXT_PUBLIC_SUPABASE_ANON_KEY, serviceKey: e.SUPABASE_SERVICE_ROLE_KEY, dbUrl: e.DATABASE_URL }
  }
  const out = execFileSync('npx', ['supabase', 'status', '-o', 'env'], { encoding: 'utf8' })
  const vars = Object.fromEntries(
    out.split('\n').flatMap((l) => {
      const m = /^([A-Z_]+)="?(.*?)"?$/.exec(l.trim())
      return m ? [[m[1], m[2]]] : []
    }),
  )
  return { url: vars.API_URL!, anonKey: vars.ANON_KEY!, serviceKey: vars.SERVICE_ROLE_KEY!, dbUrl: vars.DB_URL! }
}
