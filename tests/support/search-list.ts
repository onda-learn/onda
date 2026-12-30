import { expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Record<'lessonList' | 'explore', { search: string }>

// The Lessons tab and Explore are paged: a row is sure to be on screen only after a search for its title. The search
// is typed again until the row shows, because text typed before the page hydrates sends no search.
export async function searchList(page: Page, list: 'lessonList' | 'explore', title: string) {
  const box = page.getByRole('searchbox', { name: en[list].search })
  await expect(async () => {
    await box.fill('')
    await box.fill(title)
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 2000 })
  }).toPass()
}
