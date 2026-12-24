import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { screens } from '../../app/studio/screens'
import { SCENE_ORDER, SLOTS } from '@/features/ocean/services/islands'
import { SCENE_SPOTS } from '@/features/ocean/scenes/scene-svg.generated'
import { shownSlots } from '../support/reef'

// Runs against `next dev`: the studio is absent from the production build.
const messages = (lang: string) => JSON.parse(readFileSync(`messages/${lang}.json`, 'utf8'))

test.beforeEach(async ({ page }) => {
  // No mock may need the network.
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
  )
})

test('the hub lists every mock and each of its states', async ({ page }) => {
  await page.goto('/studio')
  for (const s of screens) {
    for (const state of s.states) {
      await expect(page.locator(`a[href="/studio/${s.slug}?state=${state}"]`), `${s.slug}:${state}`).toBeVisible()
    }
  }
})

const WIDE_WIDTHS = [761, 1024, 1280, 1440, 1920]

for (const s of screens) {
  for (const state of s.states) {
    test(`${s.slug} ?state=${state} renders without errors or horizontal scroll`, async ({ page }) => {
      const errors: string[] = []
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      page.on('pageerror', (e) => errors.push(e.message))
      await page.setViewportSize({ width: 320, height: 640 })
      await page.goto(`/studio/${s.slug}?state=${state}`)
      // includeHidden: an open dialog hides the page behind it from assistive technology, once the page hydrates.
      await expect(page.getByRole('main', { includeHidden: true })).toBeVisible()
      await expect(page.getByRole('heading', { level: 1, includeHidden: true })).toBeVisible()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
      // One narrow scale: every text node computes to a stock Tailwind size (text-sm, base, lg, xl).
      const sizes = await page.evaluate(() => {
        const found = new Set<number>()
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (n.textContent?.trim() && n.parentElement)
            found.add(parseFloat(getComputedStyle(n.parentElement).fontSize))
        }
        return [...found]
      })
      expect(sizes.filter((px) => ![14, 16, 18, 20].includes(px))).toEqual([])
      // The wide layout (E08-REQ-25): no sideways scroll and only stock sizes at every width from 761 px.
      for (const width of [390, ...WIDE_WIDTHS]) {
        await page.setViewportSize({ width, height: 800 })
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
          `${width}px`,
        ).toBeLessThanOrEqual(0)
        expect(
          await page.evaluate(() =>
            [
              ...new Set(
                [...document.querySelectorAll('main *, [role=dialog] *')]
                  .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()))
                  .map((e) => getComputedStyle(e).fontSize),
              ),
            ].filter((px) => !['14px', '16px', '18px', '20px'].includes(px)),
          ),
          `${width}px`,
        ).toEqual([])
      }
      expect(errors).toEqual([])
    })
  }
}

test('the video mock carries no privacy block and keeps the activity count as text', async ({ page }) => {
  await page.goto('/studio/video?state=ready')
  await expect(page.getByText(messages('en').privacy.others)).toHaveCount(0)
  await expect(page.getByText('Step 2 of 4')).toHaveClass(/sr-only/)
})

test('the quiz mock carries no privacy block', async ({ page }) => {
  await page.goto('/studio/quiz?state=question')
  await expect(page.getByText(messages('en').privacy.others)).toHaveCount(0)
})

test('the profile links to the full privacy statement and back', async ({ page }) => {
  const p = messages('en').privacy
  await page.goto('/studio/profile?state=form')
  await page.getByRole('link', { name: p.title }).click()
  await expect(page).toHaveURL(/\/studio\/privacy/)
  for (const line of [p.mine, p.others, p.operator]) await expect(page.getByText(line)).toBeVisible()
  await page.getByRole('link', { name: p.back }).click()
  await expect(page).toHaveURL(/\/studio\/profile/)
})

test('the set-password mock shows a message for the failing field', async ({ page }) => {
  await page.goto('/studio/set-password?state=name-error')
  await expect(page.getByRole('alert').filter({ hasText: messages('en').setPassword.errorDisplayName })).toBeVisible()
  await page.goto('/studio/set-password?state=password-error')
  await expect(
    page.getByRole('alert').filter({ hasText: messages('en').setPassword.error.replace('{min}', '8') }),
  ).toBeVisible()
})

test('the sign-in mock shows the service-unavailable notice above the form', async ({ page }) => {
  await page.goto('/studio/sign-in?state=unavailable')
  await expect(page.getByRole('alert').filter({ hasText: messages('en').unavailable.title })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: messages('en').signIn.title })).toBeVisible()
})

test('the code sign-in mock puts focus in the code field and offers a new code or another email', async ({ page }) => {
  const t = messages('en').signIn
  await page.goto('/studio/sign-in?state=code')
  const code = page.getByLabel(t.code)
  await expect(code).toBeFocused()
  // Eight digits only. A ninth digit replaces the last one once the field has settled, so typing past eight is a race, not a rule.
  await page.keyboard.type('12a345678')
  await expect(code).toHaveValue('12345678')
  await code.fill('')
  await page.evaluate(() => navigator.clipboard?.writeText?.('87654321').catch(() => {}))
  await page.keyboard.insertText('87654321')
  await expect(code).toHaveValue('87654321')
  const box = await page.locator('[data-slot="input-otp-slot"]').first().boundingBox()
  expect(box!.height).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(
    true,
  )
  await expect(page.getByRole('button', { name: t.resend })).toBeVisible()
  await expect(page.getByRole('button', { name: t.otherEmail })).toBeVisible()
  await page.goto('/studio/sign-in?state=code-error')
  await expect(page.getByRole('alert').filter({ hasText: t.codeError })).toBeVisible()
  await page.goto('/studio/set-password?state=name-only')
  await expect(page.getByLabel(messages('en').setPassword.displayName)).toBeVisible()
  await expect(page.getByLabel(messages('en').setPassword.password)).toHaveCount(0)
  await expect(page.getByLabel(messages('en').setPassword.displayName)).toBeFocused()
  await expect(page.getByLabel(messages('en').profile.nickname)).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(8)
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await page.goto('/studio/set-password?state=nickname-error')
  await expect(page.getByRole('alert').filter({ hasText: messages('en').setPassword.errorNickname })).toBeVisible()
})

test('the profile mock shows the names, the language link and sign out', async ({ page }) => {
  await page.goto('/studio/profile?state=saved')
  const p = messages('en').profile
  await expect(page.getByLabel(p.displayName)).toBeVisible()
  await expect(page.getByLabel(p.nickname)).toBeVisible()
  await expect(page.getByRole('link', { name: p.language })).toHaveAttribute('href', '/studio/language')
  await expect(page.getByRole('button', { name: p.signOut })).toBeVisible()
  await expect(page.getByText(p.saved)).toBeVisible()
})

test('the profile mock offers the eight portraits, none chosen, and the placeholder initial', async ({ page }) => {
  await page.goto('/studio/profile?state=form')
  const names = messages('en').avatars
  const group = page.getByRole('radiogroup', { name: messages('en').profile.avatar })
  await expect(group.getByRole('radio')).toHaveCount(8)
  for (const name of Object.values<string>(names)) await expect(group.getByRole('radio', { name })).not.toBeChecked()
  await expect(page.locator('[data-avatar="none"]').first()).toHaveText('L')
})

test('the profile mock shows a chosen portrait selected, and the save error', async ({ page }) => {
  await page.goto('/studio/profile?state=chosen')
  await expect(page.getByRole('radio', { name: messages('en').avatars.turtle })).toBeChecked()
  await expect(page.locator('img[data-avatar="turtle"]').first()).toBeVisible()
  await page.goto('/studio/profile?state=avatar-error')
  await expect(page.getByRole('alert').filter({ hasText: messages('en').profile.avatarError })).toBeVisible()
})

test('the My Ocean mock shows the member avatar', async ({ page }) => {
  await page.goto('/studio/ocean?state=small')
  await expect(page.locator('main img[data-avatar="turtle"]')).toBeVisible()
})

test('the privacy statement follows the interface language', async ({ browser }) => {
  const ctx = await browser.newContext({
    locale: 'vi',
    extraHTTPHeaders: { 'Accept-Language': 'vi' },
    baseURL: 'http://localhost:3101',
  })
  const page = await ctx.newPage()
  await page.goto('/studio/privacy?state=statement')
  await expect(page.getByText(messages('vi').privacy.mine)).toBeVisible()
  await ctx.close()
})

test('the quiz selection can change before Check', async ({ page }) => {
  await page.goto('/studio/quiz?state=question')
  const check = page.getByRole('button', { name: messages('en').quiz.check })
  await expect(check).toBeDisabled()
  await page.getByRole('button', { name: /^A / }).click()
  await expect(check).toBeEnabled()
  await page.getByRole('button', { name: /^B/ }).click()
  await expect(page.getByRole('button', { name: /^B/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: /^A / })).toHaveAttribute('aria-pressed', 'false')
})

// E05-REQ-04.2: five lectures, so a theme with fewer landmarks reuses them.
const artwork = {
  islands: { landmarks: ['beacon', 'falls', 'palm'], marker: 'boat' },
  mountains: { landmarks: ['camp', 'lodge', 'summit'], marker: 'pack' },
  space: { landmarks: ['aqua', 'luna', 'nova', 'solis', 'vega'], marker: 'rocket' },
} as const
for (const [theme, { landmarks, marker }] of Object.entries(artwork)) {
  test(`the course-map mock draws the ${theme} landmarks and marker`, async ({ page }) => {
    await page.goto(`/studio/course-map?state=${theme}`)
    const files = await page.locator('main img').evaluateAll((els) => els.map((e) => e.getAttribute('src') ?? ''))
    const drawn = files
      .filter((f) => f.startsWith('/journey/'))
      .map((f) => f.replace('/journey/', '').replace('.svg', ''))
    expect(drawn.filter((f) => f.endsWith(`/${marker}`))).toEqual([`${theme}/${marker}`])
    const used = drawn.filter((f) => !f.endsWith(`/${marker}`))
    expect(used).toHaveLength(5)
    for (const f of used) expect(landmarks.map((l) => `${theme}/${l}`)).toContain(f)
    expect(new Set(used).size).toBe(Math.min(5, landmarks.length))
    for (const img of await page.locator('main img[src^="/journey/"]').all())
      await expect(img).toHaveAttribute('alt', '')
  })
}

test('the course-map mock: full-bleed sky, header counters as on home, a pinned action naming the lesson, icons for states', async ({
  page,
}) => {
  const en = messages('en')
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/studio/course-map?state=space')
  await expect(page.locator('[data-chip="stars"]')).toContainText('17')
  await expect(page.locator('[data-chip="streak"]')).toContainText('3')
  const list = page.getByRole('list', { name: en.courseMap.mapLabel })
  await expect(list.getByRole('link')).toHaveCount(10)
  await expect(list.getByRole('link').first().locator('svg')).toHaveCount(1)
  await expect(page.getByRole('link', { name: en.courseMap.continue.replace('{n}', '5') })).toContainText(
    'Following up 1',
  )
  // The sky reaches both screen edges.
  const box = await page.getByRole('main').boundingBox()
  expect([box!.x, box!.width]).toEqual([0, 320])

  await page.goto('/studio/course-map?state=long')
  await expect(list.getByRole('link')).toHaveCount(32)
  await expect(list.getByRole('link', { name: /Lesson 18/ })).toBeInViewport()
  await expect(list.getByRole('link').first()).not.toBeInViewport()

  await page.goto('/studio/course-map?state=complete')
  await expect(page.getByText(en.courseMap.completeTitle)).toBeVisible()
  await expect(page.getByRole('link', { name: en.courseMap.continue.split(' ')[0]! })).toHaveCount(0)
})

for (const theme of ['space', 'islands', 'mountains']) {
  test(`the course-map mock in ${theme}: two columns from 761 px, no sideways scroll, a landmark changes the left card (E05-REQ-09)`, async ({
    page,
  }) => {
    const en = messages('en')
    for (const width of [761, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`/studio/course-map?state=${theme}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ).toBeLessThanOrEqual(0)
      const list = (await page.getByRole('list', { name: en.courseMap.mapLabel }).boundingBox())!
      const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!
      expect(title.x + title.width).toBeLessThanOrEqual(list.x)
      // The left card holds the current stage and its action; there is no pinned bar.
      const card = page.getByRole('region', { name: 'Following up' })
      await expect(card.getByRole('link', { name: 'Following up 1' })).toContainText('+3')
      await expect(card.getByRole('link', { name: en.courseMap.continue.replace('{n}', '5') })).toBeVisible()
      await expect(page.getByRole('link', { name: en.courseMap.continue.replace('{n}', '5') })).toHaveCount(1)
      // Every font on the screen is a stock size.
      const sizes = await page.evaluate(() => [
        ...new Set(
          [...document.querySelectorAll('main *')]
            .filter(
              (e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()),
            )
            .map((e) => getComputedStyle(e).fontSize),
        ),
      ])
      for (const size of sizes) expect(['14px', '16px', '18px', '20px']).toContain(size)
    }
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.getByRole('list', { name: en.courseMap.mapLabel }).getByRole('button', { name: 'Listening' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const card = page.getByRole('region', { name: 'Listening' })
    await expect(card.getByRole('link', { name: 'Listening 2' })).toContainText(en.courseMap.stopDone)
    await expect(card.getByRole('link', { name: en.courseMap.open.replace('{n}', '3') })).toBeVisible()
  })
}

test('the course-map mock: the stage dialog on a phone, and the marker on its way (E05-REQ-06.5, 08.1)', async ({
  page,
}) => {
  const en = messages('en')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/studio/course-map?state=stage')
  const dialog = page.getByRole('dialog', { name: 'Following up' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('link', { name: en.courseMap.continue.replace('{n}', '5') })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  await page.goto('/studio/course-map?state=travel')
  await expect(page.locator('[data-travel]')).toBeVisible()
  await expect(page.locator('[data-travel]')).toHaveCount(0)
  expect(page.url()).toContain('state=travel')
})

const rewardLines = {
  complete: [],
  'daily-and-lesson': ['Daily star', 'Lesson reward'],
  'lesson-only': ['Lesson reward'],
  'streak-bonus': ['Daily star', 'Lesson reward', 'Streak bonus'],
}
for (const [state, lines] of Object.entries(rewardLines)) {
  test(`the summary mock lists ${lines.length} reward line(s) in the ${state} state`, async ({ page }) => {
    await page.goto(`/studio/summary?state=${state}`)
    const items = page.getByRole('listitem')
    await expect(items).toHaveCount(lines.length)
    for (const [i, line] of lines.entries()) await expect(items.nth(i)).toContainText(line)
  })
}

const [FIRST, SECOND, THIRD, FOURTH] = SCENE_ORDER
const CYCLE = SCENE_ORDER.reduce((sum, name) => sum + SLOTS[name], 0)

test('the ocean mock states: empty reef, a few pieces, a full reef plus three, more than one cycle; returning welcomes', async ({
  page,
}) => {
  const o = messages('en').ocean
  const big = '[data-reef="full"]'
  const finished = page.locator('[data-finished-island]')
  await page.goto('/studio/ocean?state=empty')
  await expect(page.getByText(o.emptyBody)).toBeVisible()
  await expect(page.locator(`${big}[data-island="1"][data-scene="${FIRST}"]`)).toBeVisible()
  await expect(shownSlots(page, big)).toHaveCount(0)
  await expect(finished).toHaveCount(0)

  await page.goto('/studio/ocean?state=small')
  await expect(shownSlots(page, big)).toHaveCount(4)
  await expect(page.getByText(o.changed.replace('{title}', 'Ask follow-up questions'))).toBeVisible()
  await expect(page.locator('[data-chip="stars"] .sr-only')).toHaveText('17 stars')
  await expect(page.locator('[data-chip="streak"] .sr-only')).toHaveText('3 learning days in a row')
  await expect(page.locator('[data-chip="streak"] > span[aria-hidden="true"]')).toHaveText('3')
  await expect(finished).toHaveCount(0)

  // A full first island and three pieces on the second: the second is large, the first is a finished picture below.
  await page.goto('/studio/ocean?state=second')
  await expect(page.locator(`${big}[data-island="2"][data-scene="${SECOND}"]`)).toBeVisible()
  await expect(shownSlots(page, big)).toHaveCount(3)
  await expect(finished).toHaveCount(1)
  await expect(finished.locator(`[data-scene="${FIRST}"]`)).toHaveCount(1)
  await expect(shownSlots(page, '[data-finished-island]')).toHaveCount(SLOTS[FIRST])
  await expect(finished.locator('.sr-only')).toHaveText('Island 1, complete')
  await expect(finished.locator('.island-live')).toHaveCount(0)

  // More than one cycle: four full islands, then the first scene again with five pieces. Finished islands list newest first.
  await page.goto('/studio/ocean?state=large')
  await expect(page.locator(`${big}[data-island="5"][data-scene="${FIRST}"]`)).toBeVisible()
  await expect(shownSlots(page, big)).toHaveCount(5)
  await expect(finished).toHaveCount(4)
  await expect(finished.locator('.sr-only')).toHaveText([
    'Island 4, complete',
    'Island 3, complete',
    'Island 2, complete',
    'Island 1, complete',
  ])
  await expect(page.locator('[data-reef="thumb"]')).toHaveCount(4)
  await expect(page.locator('[data-chip="pieces"]')).toHaveText(`${o.pieces}: ${CYCLE + 5}`)
  // Every island has its own ids, so two copies of one scene never share one.
  const ids = await page.evaluate(() => [...document.querySelectorAll('main svg [id]')].map((el) => el.id))
  expect(ids.length).toBeGreaterThan(10)
  expect(new Set(ids).size).toBe(ids.length)

  await page.goto('/studio/ocean?state=returning')
  await expect(page.getByText(o.welcomeBack)).toBeVisible()
})

// E06-REQ-12.3: what moves, by kind. All of it stops under reduced motion.
const MOTION: Record<string, string[]> = {
  fish: ['fish-swim', 'fish-bob'],
  turtle: ['fish-swim', 'glide-bob', 'glide-tilt'],
  ray: ['fish-swim', 'glide-bob', 'glide-tilt'],
  jelly: ['jelly-rise', 'jelly-squash'],
  seahorse: ['seahorse-bob'],
  octopus: ['floor-shuffle'],
  crab: ['floor-shuffle'],
  coral: ['coral-sway'],
  plant: ['plant-sway'],
  detail: [],
}

test('every kind of piece moves its own way on the live island, and nothing moves under reduced motion', async ({
  page,
}) => {
  const seen = new Set<string>()
  // Visitors change each day, so a few days show every species of the pack.
  for (const [i, scene, day] of [FIRST, SECOND, THIRD, FOURTH].flatMap((scene, i) =>
    [1, 2, 3, 4, 5, 6].map((day) => [i, scene, day] as const),
  )) {
    await page.goto(`/studio/ocean?state=${i === 0 ? 'full' : `full-${i + 1}`}&day=${day}`)
    const reef = page.locator(`[data-reef="full"][data-scene="${scene}"]`)
    await expect(reef).toBeVisible()
    const pieces = await reef.evaluate((root) =>
      [...root.querySelectorAll('[data-move]')].map((move) => {
        const piece = move.parentElement!
        const animations = move
          .getAnimations()
          .map((a) => ({ name: (a as CSSAnimation).animationName, duration: Number(a.effect!.getTiming().duration) }))
        return {
          kind: piece.getAttribute('data-kind')!,
          piece: piece.getAttribute('data-piece')!,
          animations,
          events: getComputedStyle(move).pointerEvents,
        }
      }),
    )
    expect(pieces.length, scene).toBeGreaterThan(15)
    for (const p of pieces) {
      const key = p.kind === 'friend' ? p.piece : p.kind
      seen.add(key)
      expect(p.animations.map((a) => a.name).toSorted(), `${scene} ${p.piece}`).toEqual(MOTION[key]!.toSorted())
      for (const a of p.animations) expect(a.duration, `${p.piece} ${a.name}`).toBeGreaterThanOrEqual(4000)
      expect(p.events).toBe('none')
    }
    // The reef carries no label, control or text.
    await expect(reef.locator('a, button, [tabindex]')).toHaveCount(0)
    await expect(reef).toHaveAttribute('aria-hidden', 'true')
  }
  expect([...seen].toSorted()).toEqual(Object.keys(MOTION).toSorted())

  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const state of ['full', 'full-2', 'full-3', 'full-4']) {
    await page.goto(`/studio/ocean?state=${state}`)
    await expect(page.locator('[data-reef="full"]')).toBeVisible()
    expect(await page.evaluate(() => document.getAnimations().length), state).toBe(0)
  }
})

// Bug 2026-12-21: swimmers left the frame and passed under the chips. Animations are frozen at many times; every creature's
// box stays inside the picture and off the chips, on the narrowest and a wide phone.
test('no creature leaves the reef frame or passes under the chips, at any moment', async ({ page }) => {
  const urls = [
    ...[FIRST, SECOND, THIRD, FOURTH].flatMap((_, i) =>
      [1, 5, 10].map((day) => `/studio/ocean?state=${i === 0 ? 'full' : `full-${i + 1}`}&day=${day}`),
    ),
    '/studio/home?state=courses&day=4',
    '/studio/home?state=courses&day=9',
  ]
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    for (const url of urls) {
      await page.goto(url)
      await expect(page.locator('[data-layer="reef"]').first()).toBeVisible()
      const trouble = await page.evaluate(() => {
        const reef = document.querySelector('[data-layer="reef"]')!.closest('[data-reef]')!
        const frame = reef.querySelector('svg')!.getBoundingClientRect()
        const chips = [...document.querySelectorAll('[data-chip]:not(.sr-only)')].map((c) => c.getBoundingClientRect())
        const bodies = [
          ...reef.querySelectorAll(
            '[data-layer="reef"] > g:is([data-kind="fish"], [data-kind="friend"]):not([display]) [data-move] > g > svg',
          ),
        ]
        const found: string[] = []
        for (let t = 0; t < 60_000; t += 1_700) {
          document.getAnimations().forEach((a) => {
            a.pause()
            a.currentTime = t
          })
          for (const el of bodies) {
            const r = el.getBoundingClientRect()
            const name = el.closest('[data-piece]')!.getAttribute('data-piece')
            if (
              r.left < frame.left - 0.5 ||
              r.right > frame.right + 0.5 ||
              r.top < frame.top - 0.5 ||
              r.bottom > frame.bottom + 0.5
            )
              found.push(`${name} outside the frame at ${t} ms`)
            for (const c of chips)
              if (r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top)
                found.push(`${name} under a chip at ${t} ms`)
          }
        }
        return found
      })
      expect(trouble, `${url} at ${width} px`).toEqual([])
    }
  }
})

// Bug 2026-12-21: a turn was a slow scaleX through zero, so a creature hung as a line for seconds.
test('a swimmer turns in well under half a second, so it is never seen as a line', async ({ page }) => {
  await page.goto('/studio/ocean?state=full')
  const turns = await page.evaluate(() => {
    const rule = [...document.styleSheets]
      .flatMap((s) => [...s.cssRules])
      .find((r) => r instanceof CSSKeyframesRule && r.name === 'fish-swim') as CSSKeyframesRule
    const stops = [...rule.cssRules]
      .flatMap((r) =>
        (r as CSSKeyframeRule).keyText
          .split(',')
          .map((k) => ({ at: parseFloat(k), flipped: (r as CSSKeyframeRule).style.transform.includes('scaleX(-1)') })),
      )
      .toSorted((x, y) => x.at - y.at)
    // The longest loop of a swimmer, from its own animation.
    const longest = Math.max(
      ...[...document.querySelectorAll('[data-layer="reef"] [data-move]')].flatMap((el) =>
        el
          .getAnimations()
          .filter((a) => (a as CSSAnimation).animationName === 'fish-swim')
          .map((a) => Number(a.effect!.getTiming().duration)),
      ),
    )
    // Each turn is the gap between two neighbouring stops that face opposite ways, as a share of the loop.
    const spans = stops
      .slice(1)
      .flatMap((stop, i) => (stop.flipped !== stops[i]!.flipped ? [stop.at - stops[i]!.at] : []))
    return { longest, spans }
  })
  expect(turns.longest).toBeGreaterThan(40_000)
  expect(turns.spans).toHaveLength(2)
  for (const span of turns.spans) expect((span / 100) * turns.longest).toBeLessThan(500)
})

test('a creature just earned fades and slides in', async ({ page }) => {
  // The fourth piece of the first scene is a creature spot: today's visitor is a fish or a sea friend.
  await page.goto('/studio/ocean?state=new-coral')
  const grown = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-reef="full"] [data-slot][data-grow]')].map((el) => ({
        kind: el.getAttribute('data-kind'),
        animations: el.getAnimations().map((a) => (a as CSSAnimation).animationName),
      })),
    )
  await expect.poll(grown).toEqual([{ kind: expect.stringMatching(/^(fish|friend)$/), animations: ['friend-in'] }])
})

// E06-REQ-13: the creatures are the day's visitors. Everything that stands still stays put.
test('another day brings other visitors to the same creature spots, and the corals stay put', async ({ page }) => {
  const reef = '[data-reef="full"]'
  const look = async (day: number) => {
    await page.goto(`/studio/ocean?state=full&day=${day}`)
    await expect(page.locator(reef)).toBeVisible()
    return page.locator(reef).evaluate((root) => {
      const pieces = [...root.querySelectorAll('[data-layer="reef"] > g:not([display])')]
      const creature = (el: Element) => ['fish', 'friend'].includes(el.getAttribute('data-kind')!)
      return {
        visitors: pieces
          .filter(creature)
          .map(
            (el) => `${el.getAttribute('data-piece')}${el.querySelector('[data-move] > g')?.getAttribute('transform')}`,
          ),
        slots: pieces.filter(creature).map((el) => el.getAttribute('data-slot')),
        stills: pieces.filter((el) => !creature(el)).map((el) => el.outerHTML),
      }
    })
  }
  const first = await look(100)
  expect(first.visitors).toHaveLength(SCENE_SPOTS[FIRST].length)
  expect(await look(100)).toEqual(first)
  const next = await look(101)
  expect(next.visitors).not.toEqual(first.visitors)
  expect(next.slots).toEqual(first.slots)
  expect(next.stills).toEqual(first.stills)
  expect(first.stills.length).toBeGreaterThan(20)
})

test('the home reef shows the same visitors as My Ocean on the same day', async ({ page }) => {
  const visitors = (selector: string) =>
    page
      .locator(`${selector} [data-layer="reef"] > g:is([data-kind="fish"], [data-kind="friend"]):not([display])`)
      .evaluateAll((els) =>
        els.map(
          (el) => `${el.getAttribute('data-piece')}${el.querySelector('[data-move] > g')?.getAttribute('transform')}`,
        ),
      )
  await page.goto('/studio/home?state=courses&day=104')
  const home = await visitors('[data-reef="compact"]')
  await page.goto('/studio/ocean?state=small&day=104')
  expect(home).toHaveLength(2 + 1)
  expect(await visitors('[data-reef="full"]')).toEqual(home)
})

test('touch targets are at least 44 CSS px', async ({ page }) => {
  for (const url of [
    '/studio/quiz?state=wrong',
    '/studio/home?state=courses',
    '/studio/lessons?state=many',
    '/studio/course-map?state=space',
    '/studio/sign-in?state=form',
    '/studio/ocean?state=small',
    '/studio/summary?state=streak-bonus',
  ]) {
    await page.goto(url)
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('main a, main button, main input, nav[aria-label] a')]
        .map((el) => ({ el: el.textContent?.trim() || el.getAttribute('name'), h: el.getBoundingClientRect().height }))
        .filter((x) => x.h > 0 && x.h < 43.5),
    )
    expect(small, url).toEqual([])
  }
})

// E06-REQ-08.1 to 08.5, 09.1, 10.1, 10.3
test('the home mock states: greeting, reef, card and courses; the three other greetings; nothing left to learn; no courses; no lessons; a failed reef read', async ({
  page,
}) => {
  const en = messages('en')
  const reef = page.locator('[data-reef="compact"]')
  const keep = page.getByRole('link', { name: en.home.keepLearning, exact: true })
  const reefLink = page.getByRole('link', { name: en.ocean.link, exact: true })
  const line = page.locator('[data-greeting-line]')
  const courseRow = page.getByRole('list', { name: en.home.courses })
  const bar = page.getByRole('navigation', { name: en.nav.label })

  await page.goto('/studio/home?state=courses')
  await expect(page.getByRole('heading', { level: 1, name: 'Lan' })).toBeVisible()
  await expect(line).toHaveText(en.home.greetingToday)
  await expect(reef).toBeVisible()
  await expect(reefLink).toHaveAttribute('href', '/studio/ocean')
  await expect(shownSlots(page)).toHaveCount(4)
  await expect(page.locator('[data-chip="streak"] .sr-only')).toHaveText('3 learning days in a row')
  await expect(keep).toHaveAttribute('href', '/studio/video')
  await expect(keep).toHaveAccessibleDescription('Follow up with care')
  await expect(page.getByText('0 of 2 steps done')).toBeVisible()
  await expect(courseRow.getByRole('listitem')).toHaveCount(2)
  await expect(courseRow.getByRole('link', { name: /Everyday conversations/ })).toHaveAttribute(
    'href',
    '/studio/course-map',
  )
  await expect(bar.getByRole('link', { name: en.nav.home, exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(bar.getByRole('link', { name: en.nav.lessons, exact: true })).toHaveAttribute('href', '/studio/lessons')

  for (const [state, text] of [
    ['plain', en.home.greetingPlain],
    ['back', en.home.greetingBack],
    ['first', en.home.greetingFirst],
  ] as const) {
    await page.goto(`/studio/home?state=${state}`)
    await expect(line, state).toHaveText(text)
    await expect(keep, state).toBeVisible()
  }
  await expect(shownSlots(page)).toHaveCount(0)

  // The island being built is the one on the home page: here the second, with three pieces.
  await page.goto('/studio/home?state=second-island')
  await expect(page.locator(`[data-reef="compact"][data-island="2"][data-scene="${SECOND}"]`)).toBeVisible()
  await expect(shownSlots(page)).toHaveCount(3)
  await expect(page.locator('[data-finished-island]')).toHaveCount(0)

  // E06-REQ-08.5: nothing left to learn. The card says so and offers the Lessons tab.
  await page.goto('/studio/home?state=all-done')
  await expect(keep).toHaveCount(0)
  await expect(page.getByText(en.home.allDone)).toBeVisible()
  await expect(page.getByRole('link', { name: en.home.openLessons, exact: true })).toHaveAttribute(
    'href',
    '/studio/lessons',
  )
  await expect(courseRow).toBeVisible()

  // E06-REQ-09.1: with no course, the row is absent.
  await page.goto('/studio/home?state=no-courses')
  await expect(keep).toBeVisible()
  await expect(courseRow).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2, name: en.home.courses })).toHaveCount(0)

  await page.goto('/studio/home?state=empty')
  await expect(page.getByText(en.lessonList.emptyTitle)).toBeVisible()
  await expect(keep).toHaveCount(0)
  await expect(courseRow).toHaveCount(0)

  // E06-REQ-10.3: no reef, and the greeting, the card and the courses still stand. My Ocean stays one link away.
  await page.goto('/studio/home?state=reef-failed')
  await expect(reef).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Lan' })).toBeVisible()
  await expect(line).toHaveText(en.home.greetingPlain)
  await expect(keep).toBeVisible()
  await expect(courseRow.getByRole('listitem')).toHaveCount(2)
  await expect(reefLink).toHaveAttribute('href', '/studio/ocean')
})

// E06-REQ-08.5, 09.1, 10.3: long Vietnamese names at the narrowest phone.
test('the home mock with long Vietnamese names fits 320 px with no overlap and no sideways page scroll', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    locale: 'vi',
    extraHTTPHeaders: { 'Accept-Language': 'vi' },
    baseURL: 'http://localhost:3101',
    viewport: { width: 320, height: 640 },
  })
  const page = await ctx.newPage()
  await page.goto('/studio/home?state=long-names')
  await expect(page.getByRole('link', { name: messages('vi').home.keepLearning, exact: true })).toBeVisible()
  const facts = await page.evaluate(() => {
    const clipped = [...document.querySelectorAll('main h1, main h2, main p, main a, main span, nav[aria-label] a')]
      .filter(
        (el) =>
          !el.closest('.sr-only') && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline',
      )
      .map((el) => el.textContent?.trim().slice(0, 30))
    const parts = [...document.querySelectorAll('[data-reef-overlay] > *')].map((el) => el.getBoundingClientRect())
    const overlaps = parts.flatMap((a, i) =>
      parts
        .slice(i + 1)
        .filter((b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1)
        .map(() => i),
    )
    return { clipped, overlaps, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth }
  })
  expect(facts).toEqual({ clipped: [], overlaps: [], wide: 0 })
  await ctx.close()
})

// E13-REQ-33, 34: the Lessons tab is one searchable list of lessons, each naming its courses.
test('the lessons-tab mock lists lessons with their courses, marks their state, and searches', async ({ page }) => {
  const en = messages('en')
  await page.goto('/studio/lessons?state=many')
  await expect(page.getByRole('heading', { level: 1, name: en.lessonList.title })).toBeVisible()
  await expect(page.locator('[data-reef]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: en.home.keepLearning, exact: true })).toHaveCount(0)
  await expect(
    page.getByRole('navigation', { name: en.nav.label }).getByRole('link', { name: en.nav.lessons, exact: true }),
  ).toHaveAttribute('aria-current', 'page')
  const card = (name: string) => page.getByRole('link', { name: new RegExp(name) })
  await expect(card('Ask without leading')).toContainText(en.lessonList.done)
  await expect(card('Give a pause room')).toContainText(
    en.lessonList.progress.replace('{done}', '1').replace('{total}', '2'),
  )
  await expect(card('Be specific')).not.toContainText(en.lessonList.done)
  await page.getByRole('searchbox', { name: en.lessonList.search }).fill('zzz')
  await expect(page.getByText(en.lessonList.noMatch)).toBeVisible()
  await page.goto('/studio/lessons?state=none')
  await expect(page.getByText(en.lessonList.emptyTitle)).toBeVisible()
})

test('the profile mock keeps every control in place when the saved notice shows', async ({ page }) => {
  const tops = async (state: string) => {
    await page.goto(`/studio/profile?state=${state}`)
    return page
      .locator('main')
      .evaluate((main) =>
        [...main.querySelectorAll('input, button, a, label')].map((e) =>
          Math.round(e.getBoundingClientRect().top + window.scrollY),
        ),
      )
  }
  const idle = await tops('form')
  const saved = await tops('saved')
  await expect(page.getByText(messages('en').profile.saved)).toBeVisible()
  expect(saved).toEqual(idle)
})

test('the review mock for a question never answered says so and opens its lesson', async ({ page }) => {
  const en = messages('en')
  await page.goto('/studio/review?state=not-answered')
  await expect(page.getByText(en.review.notAnswered)).toBeVisible()
  await expect(page.getByRole('link', { name: en.review.openLesson })).toBeVisible()
  await expect(page.getByText(en.accessLost.title)).toHaveCount(0)
})

// E08-REQ-25: from 761 px the bottom bar becomes a left rail; below it nothing changes.
for (const [slug, current] of [
  ['home', 'Home'],
  ['lessons', 'Lessons'],
  ['review', 'Review'],
] as const) {
  test(`the ${slug} mock shows the rail on a wide screen and the bottom bar on a phone (E08-REQ-25)`, async ({
    page,
  }) => {
    const en = messages('en')
    const nav = page.getByRole('navigation', { name: en.nav.label })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(`/studio/${slug}${slug === 'review' ? '?state=list' : ''}`)
    const box = (await nav.boundingBox())!
    expect(box.x).toBe(0)
    expect(box.height).toBeGreaterThanOrEqual(790)
    expect(box.width).toBeLessThan(200)
    await expect(nav.getByRole('link', { name: current, exact: true })).toHaveAttribute('aria-current', 'page')
    expect(await nav.getByRole('link').allInnerTexts()).toEqual([
      en.nav.home,
      en.nav.explore,
      en.nav.lessons,
      en.nav.review,
    ])
    await expect(nav.getByRole('img', { name: en.shell.brand })).toBeVisible()
    await page.setViewportSize({ width: 390, height: 844 })
    const bar = (await nav.boundingBox())!
    expect(bar.y + bar.height).toBeGreaterThanOrEqual(843)
    expect(bar.width).toBeGreaterThanOrEqual(390)
    await expect(nav.getByRole('img')).toBeHidden()
  })
}

test('the home mock puts the reef and the keep-learning card in view at 1280 x 800 (E08-REQ-25)', async ({ page }) => {
  const en = messages('en')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/studio/home')
  const reef = (await page.locator('[data-home-reef]').boundingBox())!
  const card = (await page.getByRole('link', { name: en.home.keepLearning, exact: true }).boundingBox())!
  expect(reef.width).toBeGreaterThanOrEqual(540)
  expect(reef.y + reef.height).toBeLessThanOrEqual(800)
  expect(card.y + card.height).toBeLessThanOrEqual(800)
  expect(card.x).toBeGreaterThanOrEqual(reef.x + reef.width)
  const first = (await page.locator('main li a').first().boundingBox())!
  expect(first.y + first.height).toBeLessThanOrEqual(800)
})

test('the lesson flow and the reading screens have no rail and sit in a readable column (E08-REQ-25)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/studio/video')
  await expect(page.getByRole('navigation', { name: messages('en').nav.label })).toHaveCount(0)
  const video = (await page.locator('main [role=img].aspect-video').boundingBox())!
  expect(video.width).toBeGreaterThan(760)
  expect(video.width).toBeLessThanOrEqual(960)
  const action = (await page.getByRole('main').getByRole('link').last().boundingBox())!
  expect(action.y + action.height).toBeLessThanOrEqual(800)
  for (const slug of ['quiz', 'summary', 'privacy', 'sign-in']) {
    await page.goto(`/studio/${slug}`)
    const main = (await page.getByRole('main').boundingBox())!
    expect(main.width, slug).toBeLessThanOrEqual(640)
    expect(main.width, slug).toBeGreaterThanOrEqual(560)
  }
})

test('the lessons mock lists lessons in a grid and the ocean mock puts the island beside the finished ones (E08-REQ-25)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/studio/lessons')
  const cards = page.locator('main a[href="/studio/video"]')
  const a = (await cards.nth(0).boundingBox())!
  const b = (await cards.nth(1).boundingBox())!
  expect(b.y).toBe(a.y)
  await page.goto('/studio/ocean?state=large')
  const reef = (await page.locator('[data-reef=full]').boundingBox())!
  const done = (await page.locator('[data-finished-island]').first().boundingBox())!
  expect(reef.width).toBeGreaterThanOrEqual(540)
  expect(done.x).toBeGreaterThanOrEqual(reef.x + reef.width)
})

// Mây (story 4.3). Copy comes from the message keys; the tests assert roles, counts, states and sizes.
const may = messages('en').companion
const mayDialog = (page: Page) => page.getByRole('dialog')
const mayField = (page: Page) => mayDialog(page).getByRole('textbox', { name: may.message })
const maySend = (page: Page) => mayDialog(page).getByRole('button', { name: may.send })
const row = (page: Page) => page.getByRole('button', { name: new RegExp(`^${may.askTitle}`) })
const card = (page: Page) => page.getByRole('complementary', { name: may.name })
const openChat = (page: Page) => card(page).getByRole('button', { name: may.openChat })
const bubbles = (page: Page) => mayDialog(page).getByRole('log').locator('> div')
const choices = (page: Page) => card(page).locator('[data-choice]')

for (const [slug, state] of [
  ['video', 'ready'],
  ['quiz', 'question'],
  ['summary', 'complete'],
] as const) {
  test(`the ${slug} mock shows Mây collapsed as one row, and the row expands the card (E04-REQ-19, 28)`, async ({
    page,
  }) => {
    await page.goto(`/studio/${slug}?state=${state}`)
    await expect(row(page)).toHaveCount(1)
    await expect(row(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(row(page).locator('img')).toHaveAttribute('src', /may\.svg/)
    await expect(card(page)).toHaveCount(0)
    await row(page).click()
    await expect(card(page)).toBeVisible()
    await expect(row(page)).toHaveCount(0)
    await expect(choices(page).first()).toBeFocused()
    await card(page).getByRole('button', { name: may.collapse }).click()
    await expect(row(page)).toBeFocused()
  })
}

// The card on each step: its quick choices and the control to the full screen. Hints never exceed two.
const CHOICES: [string, string, number][] = [
  ['video', 'card', 2],
  ['video', 'card-reply', 2],
  ['quiz', 'card', 2],
  ['quiz', 'hint', 2],
  ['quiz', 'hint-last', 1],
  ['summary', 'card', 1],
  ['summary', 'role-play', 0],
  ['video', 'card-no-transcript', 0],
]
for (const [slug, state, count] of CHOICES) {
  test(`the ${slug} mock ?state=${state} shows the card with ${count} quick choice(s) (E04-REQ-19, 20)`, async ({
    page,
  }) => {
    await page.goto(`/studio/${slug}?state=${state}`)
    await expect(card(page)).toBeVisible()
    await expect(row(page)).toHaveCount(0)
    await expect(choices(page)).toHaveCount(count)
    await expect(openChat(page)).toBeVisible()
    await expect(card(page).getByRole('button', { name: may.collapse })).toBeVisible()
    const hints = card(page).getByRole('button', { name: /\d\/2/ })
    await expect(hints).toHaveCount(slug === 'quiz' && state !== 'hint-last' ? 1 : 0)
  })
}

test('the card and the conversation show one thread (E04-REQ-20)', async ({ page }) => {
  await page.goto('/studio/video?state=card-reply')
  const reply = (await card(page).locator('p').last().innerText()).trim()
  await openChat(page).click()
  await expect(bubbles(page).last()).toContainText(reply)
  await expect(bubbles(page)).toHaveCount(3)
})

for (const [slug, state, key] of [
  ['video', 'card', 'backToVideo'],
  ['quiz', 'card', 'backToQuiz'],
  ['summary', 'card', 'backToLesson'],
] as const) {
  test(`the return control on the ${slug} step names its target, and closing returns focus to the card (E04-REQ-21, 29)`, async ({
    page,
  }) => {
    await page.goto(`/studio/${slug}?state=${state}`)
    await openChat(page).click()
    await expect(mayField(page)).toBeFocused()
    await mayDialog(page).getByRole('button', { name: may[key] }).click()
    await expect(mayDialog(page)).toHaveCount(0)
    await expect(openChat(page)).toBeFocused()
  })
}

for (const state of ['opening', 'conversation', 'typing', 'replying', 'failed', 'declined', 'long']) {
  test(`the Mây mock ?state=${state} has the header, thread and composer (E04-REQ-21, 22, 23, 28)`, async ({
    page,
  }) => {
    await page.goto(`/studio/may?state=${state}`)
    const dialog = mayDialog(page)
    await expect(dialog.getByRole('heading', { level: 2, name: may.name })).toBeVisible()
    await expect(dialog.getByText(may.badge, { exact: true })).toBeVisible()
    await expect(dialog.getByRole('button', { name: may.backToVideo })).toBeVisible()
    await expect(dialog.getByRole('button', { name: may.close })).toBeVisible()
    await expect(dialog.getByRole('log')).toBeVisible()
    await expect(mayField(page)).toBeFocused()
    // Every control is a 44 px target.
    for (const box of await dialog
      .getByRole('button')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
      expect(box.height).toBeGreaterThanOrEqual(43.5)
      expect(box.width).toBeGreaterThanOrEqual(43.5)
    }
    // Send needs text, and a reply being written takes the send control away.
    if (state === 'replying') {
      await expect(maySend(page)).toHaveCount(0)
      await expect(dialog.getByRole('button', { name: may.stop })).toBeVisible()
    } else {
      await expect(maySend(page)).toBeEnabled({ enabled: state === 'typing' })
    }
  })
}

test('the card’s controls are 44 px targets', async ({ page }) => {
  await page.goto('/studio/quiz?state=card')
  for (const box of await card(page)
    .getByRole('button')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
    expect(box.height).toBeGreaterThanOrEqual(43.5)
    expect(box.width).toBeGreaterThanOrEqual(43.5)
  }
})

test('the Mây mock offers two suggestions until the learner writes (E04-REQ-22)', async ({ page }) => {
  await page.goto('/studio/may?state=opening')
  await expect(mayDialog(page).getByRole('log').locator('~ div button')).toHaveCount(2)
  await page.goto('/studio/may?state=conversation')
  await expect(mayDialog(page).getByRole('log')).toBeVisible()
  await expect(mayDialog(page).getByRole('log').locator('~ div button')).toHaveCount(0)
})

test('the Mây mock keeps the learner’s message when a reply fails, and shows a decline as a normal message (E04-REQ-27)', async ({
  page,
}) => {
  await page.goto('/studio/may?state=failed')
  const dialog = mayDialog(page)
  await expect(dialog.getByRole('alert').getByRole('button', { name: may.retry })).toBeVisible()
  await expect(bubbles(page).last()).toHaveClass(/ml-auto/)
  await page.goto('/studio/may?state=conversation')
  const normal = await bubbles(page).count()
  await page.goto('/studio/may?state=declined')
  await expect(mayDialog(page).getByRole('alert')).toHaveCount(0)
  await expect(bubbles(page)).toHaveCount(normal + 2)
  await expect(bubbles(page).last()).not.toHaveClass(/ml-auto/)
  await expect(bubbles(page).last()).toContainText(may.declinedViolence)
})

test('the Mây thread scrolls on its own, wraps long text and offers a jump to the newest message (E04-REQ-22)', async ({
  page,
}) => {
  await page.goto('/studio/may?state=long')
  const thread = mayDialog(page).getByLabel(may.thread)
  const m = () =>
    thread.evaluate((el) => ({
      gap: el.scrollHeight - el.clientHeight - el.scrollTop,
      over: el.scrollHeight > el.clientHeight,
      wide: el.scrollWidth > el.clientWidth,
    }))
  expect(await m()).toMatchObject({ gap: 0, over: true, wide: false })
  // The page behind stays put while the thread is at its end.
  await thread.hover()
  await page.mouse.wheel(0, 400)
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await expect(mayDialog(page).getByRole('button', { name: may.newest })).toHaveCount(0)
  await thread.evaluate((el) => el.scrollTo(0, 0))
  const jump = mayDialog(page).getByRole('button', { name: may.newest })
  await expect(jump).toBeVisible()
  await jump.click()
  await expect(jump).toHaveCount(0)
  expect((await m()).gap).toBe(0)
})

test('the composer keeps its text across close and reopen, grows, and sends on Enter (E04-REQ-23, 29)', async ({
  page,
}) => {
  await page.goto('/studio/video?state=card')
  await openChat(page).click()
  await expect(mayField(page)).toBeFocused()
  const field = mayField(page)
  const one = (await field.boundingBox())!.height
  await field.fill('First line')
  await field.press('Shift+Enter')
  await field.pressSequentially('Second line')
  await expect(field).toHaveValue('First line\nSecond line')
  expect((await field.boundingBox())!.height).toBeGreaterThan(one)
  await mayDialog(page).getByRole('button', { name: may.backToVideo }).click()
  await expect(mayDialog(page)).toHaveCount(0)
  await expect(openChat(page)).toBeFocused()
  await openChat(page).click()
  await expect(mayField(page)).toHaveValue('First line\nSecond line')
  await mayField(page).press('Enter')
  await expect(mayField(page)).toHaveValue('')
  await page.keyboard.press('Escape')
  await expect(openChat(page)).toBeFocused()
})

test('the Mây dialog uses the reading column from 761 px', async ({ page }) => {
  await page.goto('/studio/may?state=conversation')
  for (const width of [390, 761, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    const box = (await mayDialog(page).boundingBox())!
    expect(box.width, `${width}px`).toBe(width < 761 ? width : Math.min(640, width))
  }
})

// E09-REQ-20, 23: no number of waiting items anywhere in the review screens.
test('the review screens show no number', async ({ page }) => {
  // The star line carries "+1", like the lesson summary's, so its state is checked below.
  const daily = screens
    .find((s) => s.slug === 'daily-review')!
    .states.filter((state) => state !== 'done-star')
    .map((state) => `/studio/daily-review?state=${state}`)
  for (const url of ['/studio/review?state=due', '/studio/review?state=list', '/studio/review?state=empty', ...daily]) {
    await page.goto(url)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.getByRole('main').innerText(), url).not.toMatch(/\d/)
  }
  await page.goto('/studio/home?state=review')
  const invite = page.getByRole('region', { name: messages('en').dailyReview.inviteTitle })
  await expect(invite).toBeVisible()
  expect(await invite.innerText()).not.toMatch(/\d/)
})

// The end of a session that earned the day's review star shows one line for it, and the one that did not shows none.
test('the review end screen shows the star line only when it was earned', async ({ page }) => {
  const d = messages('en').dailyReview
  await page.goto('/studio/daily-review?state=done-star')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(d.doneTitle)
  await expect(page.getByText(d.rewardReview)).toBeVisible()
  await page.goto('/studio/daily-review?state=done')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(d.doneTitle)
  await expect(page.getByText(d.rewardReview)).toHaveCount(0)
})

// E09-REQ-22, 25: the back of a card is announced when it appears and does not move under reduced motion.
test('a turned flashcard takes focus on its back, shows four ratings and does not move under reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const d = messages('en').dailyReview
  await page.goto('/studio/daily-review?state=card')
  await expect(page.locator('[data-card-back]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: d.showAnswer })).toBeVisible()
  await page.goto('/studio/daily-review?state=card-back')
  const back = page.locator('[data-card-back]')
  await expect(back).toBeFocused()
  expect(await back.evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
  for (const name of [d.again, d.hard, d.good, d.easy])
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
})
