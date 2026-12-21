import { expect, test } from '@playwright/test'

// Runs against the production build.
test('the studio does not exist in the production build', async ({ request }) => {
  for (const path of ['/studio', '/studio/quiz?state=question']) {
    expect((await request.get(path)).status(), path).toBe(404)
  }
})
