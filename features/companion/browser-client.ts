'use client'

import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseSettings } from '@/server/settings/supabase'

// The member's own session in the browser, for the private channel of a run. It reads the session cookies, so RLS and the
// channel policy see the member. It reads nothing else: every write goes through a Server Action.
export const browserClient = ({ url, publishableKey }: SupabaseSettings) => createBrowserClient(url, publishableKey)
