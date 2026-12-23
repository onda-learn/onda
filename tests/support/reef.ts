import type { Page } from '@playwright/test'

// The pieces (one slot each) an island scene shows. Hidden slots stay in the markup, marked `display="none"`.
export const shownSlots = (page: Page, root = '[data-reef]') =>
  page.locator(`${root} [data-slot]:not([display="none"])`)

// The parts every island scene draws, whatever it holds.
export const SCENE_LAYERS = ['sea', 'rays', 'distance', 'particles', 'island', 'reef', 'bubbles']
