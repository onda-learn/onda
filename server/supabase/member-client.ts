import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseSettings } from '@/server/settings/supabase'
import type { Database } from '@/server/supabase/database.types'

// The member client carries the member's session, so RLS applies (AD-3).
export async function createMemberClient() {
  const store = await cookies()
  const { url, publishableKey } = supabaseSettings()
  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        // A Server Component cannot set cookies. The proxy has already refreshed the session.
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options))
        } catch {}
      },
    },
  })
}
