import { createServerClient } from '@supabase/ssr'
import { expect, test, type Page } from '@playwright/test'
import { localStack } from '@/tests/support/stack'

type Who = { email: string; password: string }

// Signs in without the form. The library writes the session cookies exactly as the app's proxy reads them (name,
// chunking, encoding), so the helper collects what it sets and hands it to the browser. Lands on the home page.
export async function signInAs(page: Page, who: Who, baseURL = test.info().project.use.baseURL) {
  if (!baseURL) throw new Error('signInAs needs a base URL')
  const stack = localStack()
  const jar = new Map<string, { value: string; maxAge?: number }>()
  const client = createServerClient(stack.url, stack.publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, c]) => ({ name, value: c.value })),
      setAll: (list) => list.forEach(({ name, value, options }) => jar.set(name, { value, maxAge: options?.maxAge })),
    },
  })
  const { error } = await client.auth.signInWithPassword(who)
  if (error) throw new Error(`signInAs: ${error.message}`)
  const now = Math.floor(Date.now() / 1000)
  await page.context().addCookies(
    [...jar].map(([name, c]) => ({
      name,
      value: c.value,
      url: baseURL,
      sameSite: 'Lax' as const,
      ...(c.maxAge ? { expires: now + c.maxAge } : {}),
    })),
  )
  await page.goto('/')
  await expect(page).toHaveURL(/\/$/)
}
