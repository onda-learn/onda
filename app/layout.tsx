import { NextIntlClientProvider } from 'next-intl'
import { getLocale } from 'next-intl/server'
import type { Metadata } from 'next'
import { SupabaseSettingsProvider } from '@/features/shared/supabase-settings'
import { supabaseSettings } from '@/server/settings/supabase'
import './globals.css'

export const metadata: Metadata = { title: 'Onda' }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale()
  return (
    <html lang={locale}>
      <body>
        <SupabaseSettingsProvider value={supabaseSettings()}>
          <NextIntlClientProvider>{children}</NextIntlClientProvider>
        </SupabaseSettingsProvider>
      </body>
    </html>
  )
}
