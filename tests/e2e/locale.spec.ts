import { expect, test } from '@playwright/test'
import en from '../../messages/en.json'
import vi from '../../messages/vi.json'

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
