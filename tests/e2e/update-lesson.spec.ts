import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { prepareDraft } from '@/server/lessons/save-draft'
import type { Database } from '@/server/supabase/database.types'
import { seed } from '@/supabase/seed'
import { lessonTree, service, stored, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'
import { localStack } from '@/tests/support/stack'

// An author updates a shared lesson a member has finished. The member reads the new content at the same link and is
// still finished (ADR-0050). The normal installation has no model, so the draft screen is closed here: the test starts
// and edits the update through the database as the author, and applies it from My lessons.
type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const m = (key: string) => {
  const [group, name] = key.split('.')
  return en[group!]![name!]!
}

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
test.beforeAll(async () => {
  await seed()
})

async function newMember(name: string) {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: name })
  return { id: created.data.user.id, email, password }
}

// The author's update of the lesson, with a new title and a new Slides step.
async function prepareUpdate(
  author: { email: string; password: string },
  lessonId: string,
  title: string,
  slide: string,
) {
  const stack = localStack()
  const client = createClient<Database>(stack.url, stack.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const signedIn = await client.auth.signInWithPassword(author)
  if (signedIn.error) throw new Error(signedIn.error.message)
  const started = await client.rpc('start_lesson_update', { p_lesson: lessonId })
  if (started.error) throw new Error(started.error.message)
  const draft = await stored('lessons', { id: started.data })
  const prepared = prepareDraft({ basics: { title }, slides: [{ layout: 'title', title: slide }] }, [])
  if (!prepared.ok) throw new Error(prepared.issues.join(', '))
  const saved = await client.rpc('save_lesson_draft', {
    p_lesson_id: started.data,
    p_version: draft!.version as number,
    p_basics: prepared.args.basics!,
    p_slides: prepared.args.slides!,
  })
  if (saved.error) throw new Error(saved.error.message)
}

test('an author updates a shared lesson, and a member who finished it reads the new content and stays finished', async ({
  page,
  browser,
}) => {
  const author = await newMember('Lan')
  const learner = await newMember('Minh')
  const tag = crypto.randomUUID().slice(0, 8)
  const [before, after, slide] = [`Share ${tag}`, `Updated ${tag}`, `New step ${tag}`]
  const tree = await lessonTree({ authorId: author.id, shared: true })
  await update('lessons', { id: tree.lessonId }, { title: before })

  // The member opens the link, then finishes every step.
  const context = await browser.newContext({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
  const other = await context.newPage()
  await signInAs(other, learner)
  await other.goto(`/lessons/${tree.lessonId}/1`)
  await expect(other.getByRole('heading', { name: before })).toBeVisible()
  for (const activity of [tree.videoId, tree.quizId]) {
    const done = await service.rpc('complete_activity', {
      p_member: learner.id,
      p_activity: activity,
      p_lesson: tree.lessonId,
      p_due_at: new Date().toISOString(),
    })
    expect(done.error).toBeNull()
  }

  await prepareUpdate(author, tree.lessonId, after, slide)

  await signInAs(page, author)
  await page.goto('/profile')
  const section = page.getByRole('region', { name: m('myLessons.title') })
  const rows = section.getByRole('listitem').filter({ hasText: tag })
  await rows
    .filter({ hasText: m('myLessons.updateDraft') })
    .getByRole('button', { name: m('myLessons.apply'), exact: true })
    .click()
  await page
    .getByRole('dialog', { name: m('myLessons.updateTitle') })
    .getByRole('button', { name: m('myLessons.apply'), exact: true })
    .click()

  // One row is left: the lesson, at its second version.
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(after)
  await expect(rows).toContainText(m('myLessons.edition').replace('{edition}', '2'))
  expect(await stored('lessons', { id: tree.lessonId })).toMatchObject({ title: after, edition: 2 })

  // Same link: the summary still opens, which it does only for a member who finished every step.
  await other.goto(`/lessons/${tree.lessonId}/summary`)
  await expect(other.getByRole('heading', { name: new RegExp(after) })).toBeVisible()
  await expect(other).toHaveURL(new RegExp(`/lessons/${tree.lessonId}/summary$`))
  const steps = await service
    .from('lesson_activities')
    .select('kind')
    .eq('lesson_id', tree.lessonId)
    .is('retired_at', null)
    .order('position')
  const position = steps.data!.findIndex((s) => s.kind === 'slides') + 1
  await other.goto(`/lessons/${tree.lessonId}/${position}`)
  await expect(other.getByText(slide)).toBeVisible()
  await context.close()
})
