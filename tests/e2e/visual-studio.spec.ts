import { expect, test } from '@playwright/test'
import { screens } from '../../app/studio/screens'

// Opt-in look check: every studio screen and state at a phone and a wide size, against macOS-rendered baselines.
// `threshold` is tight on purpose: the default (0.2) lets a small colour change through.
test.skip(!process.env.ONDA_VISUAL, 'set ONDA_VISUAL=1')

const SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'wide', width: 1280, height: 800 },
]

test.use({ isMobile: false, hasTouch: false, deviceScaleFactor: 1 })

test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
  )
})

for (const size of SIZES) {
  for (const s of screens) {
    for (const state of s.states) {
      test(`${s.slug}-${state}-${size.name}`, async ({ page }) => {
        await page.setViewportSize({ width: size.width, height: size.height })
        await page.goto(`/studio/${s.slug}?state=${state}`)
        await expect(page.getByRole('heading', { level: 1, includeHidden: true })).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        await expect(page).toHaveScreenshot(`${s.slug}-${state}-${size.name}.png`, {
          fullPage: true,
          animations: 'disabled',
          maxDiffPixelRatio: 0.001,
          threshold: 0.02,
        })
      })
    }
  }
}
