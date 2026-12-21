import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const load = (name: string) => JSON.parse(readFileSync(`messages/${name}.json`, 'utf8')) as { home: { title: string } }
const en = load('en')
const vi = load('vi')

for (const [lang, messages] of [['en', en], ['vi', vi]] as const) {
  test.describe(`Accept-Language: ${lang}`, () => {
    test.use({ locale: lang, extraHTTPHeaders: { 'Accept-Language': lang } })

    test('home page shows the matching text and no locale in the URL', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(messages.home.title)
      expect(new URL(page.url()).pathname).toBe('/')
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
    })
  })
}
