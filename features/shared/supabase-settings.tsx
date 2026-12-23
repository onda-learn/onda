'use client'

import { createContext, useContext } from 'react'
import type { SupabaseSettings } from '@/server/settings/supabase'

// The root layout reads the two public Supabase settings on the server and passes them down with the page (ADR-0037).
const Context = createContext<SupabaseSettings | null>(null)

export function SupabaseSettingsProvider({ value, children }: { value: SupabaseSettings; children: React.ReactNode }) {
  return <Context value={value}>{children}</Context>
}

export function useSupabaseSettings(): SupabaseSettings {
  const value = useContext(Context)
  if (!value) throw new Error('useSupabaseSettings needs SupabaseSettingsProvider above it.')
  return value
}
