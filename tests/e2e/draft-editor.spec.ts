import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { docx, pdf } from '@/tests/support/documents'
import { insert, service, stored, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'

// The author corrects and previews the draft by hand (E11 story 4). It runs with the journey of Mây: the draft screen needs a model.
type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const m = (key: string, values: Record<string, string | number> = {}) => {
  const [group, name] = key.split('.')
  return Object.entries(values).reduce((text, [k, v]) => text.replace(`{${k}}`, String(v)), en[group!]![name!]!)
}

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' }, viewport: { width: 1100, height: 900 } })
test.beforeAll(async () => {
  await seed()
})

async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  await service.from('agent_conversations').insert({ member_id: created.data.user.id, agent_key: 'may' })
  return { id: created.data.user.id, email, password }
}

// A draft of the member with two slides and one question, or without the quiz.
async function draft(authorId: string, options: { quiz?: boolean } = {}) {
  const id = (
    await insert('lessons', {
      title: 'Feedback',
      goal: 'Say what you saw',
      content_language: 'en',
      created_by: authorId,
    })
  ).id as string
  const slides = [
    { id: crypto.randomUUID(), layout: 'title', title: 'Slide A' },
    { id: crypto.randomUUID(), layout: 'points', title: 'Slide B', points: ['One', 'Two'] },
  ]
  await insert('lesson_activities', { lesson_id: id, kind: 'slides', position: 1, content: { slides } })
  const choices = [
    { id: crypto.randomUUID(), text: 'Rude' },
    { id: crypto.randomUUID(), text: 'Described' },
  ]
  if (options.quiz !== false) {
    const quiz = (await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 2 })).id as string
    const q = (
      await insert('quiz_questions', {
        activity_id: quiz,
        lesson_id: id,
        kind: 'single_choice',
        position: 1,
        content: { prompt: 'Which one?', choices },
      })
    ).id as string
    await insert('quiz_question_keys', {
      question_id: q,
      lesson_id: id,
      key: {
        correct_choice_id: choices[0]!.id,
        explanations: { [choices[0]!.id]: 'A verdict', [choices[1]!.id]: 'What happened' },
      },
    })
  }
  return { id, slides, choices }
}

const slideField = (page: Page, n: number, field: string) =>
  page.getByRole('textbox', { name: m('draft.slideField', { n, field }), exact: true })
const draftPanel = (page: Page) => page.getByRole('region', { name: m('draft.lesson') })
const slidesOf = async (lessonId: string) =>
  (await service.from('lesson_activities').select('content').eq('lesson_id', lessonId).eq('kind', 'slides').single())
    .data!.content.slides as { id: string; title: string }[]

test('an author edits the title, a slide and the correct choice, adds, moves and deletes slides, and finds it all after a reload (E11-REQ-30, 31)', async ({
  page,
}) => {
  const who = await newMember()
  const d = await draft(who.id)
  await signInAs(page, who)
  await page.goto(`/lessons/${d.id}/draft`)
  const panel = draftPanel(page)
  await panel.getByRole('button', { name: m('draft.edit'), exact: true }).click()
  const form = panel.getByRole('form', { name: m('draft.editing') })

  // Every control has a name, and the form is reached by keyboard: the first field takes typing.
  const unnamed = await form
    .locator('input, textarea, select, button')
    .evaluateAll(
      (els) =>
        els.filter(
          (el) => !(el.getAttribute('aria-label') || (el as HTMLInputElement).labels?.length || el.textContent?.trim()),
        ).length,
    )
  expect(unnamed).toBe(0)
  const title = form.getByRole('textbox', { name: m('draft.fieldLessonTitle'), exact: true })
  await title.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Feedback that helps')

  // The slides come first, then the quiz: each can have a name and a description.
  await form.getByLabel(m('draft.fieldPartTitle')).first().fill('The steps')
  await form.getByLabel(m('draft.fieldPartDescription')).last().fill('Two short cases.')
  await slideField(page, 1, m('draft.fieldTitle')).fill('Slide A, changed')
  await form
    .getByRole('radio', { name: new RegExp(m('draft.isCorrect')) })
    .nth(1)
    .check()
  // The old explanations may contradict the new key: one line asks the author to check them, until one is edited.
  await expect(form.getByText(m('draft.checkExplanations'))).toBeVisible()

  // Add a points slide at the end, move it to the top, delete the old second slide.
  await form.getByLabel(m('draft.newSlideLayout')).selectOption({ label: m('draft.layoutPoints') })
  await form.getByRole('button', { name: m('draft.addSlide') }).click()
  await slideField(page, 3, m('draft.fieldTitle')).fill('Slide C')
  await slideField(page, 3, `${m('draft.point')} 1`).fill('Only point')
  await form.getByRole('button', { name: m('draft.moveUp', { name: m('draft.slideName', { n: 3 }) }) }).click()
  await form.getByRole('button', { name: m('draft.moveUp', { name: m('draft.slideName', { n: 2 }) }) }).click()
  await form.getByRole('button', { name: m('draft.deleteItem', { name: m('draft.slideName', { n: 3 }) }) }).click()
  await form.getByRole('button', { name: m('draft.save'), exact: true }).click()
  await expect(panel.getByText(m('draft.saved'))).toBeVisible()

  await page.reload()
  await expect(draftPanel(page)).toContainText('Feedback that helps')
  await expect(draftPanel(page)).toContainText('The steps')
  await expect(draftPanel(page)).toContainText('Two short cases.')
  expect(await stored('lessons', { id: d.id })).toMatchObject({ title: 'Feedback that helps', version: 2 })
  const after = await slidesOf(d.id)
  expect(after.map((s) => s.title)).toEqual(['Slide C', 'Slide A, changed'])
  // The slide kept its id; the deleted one is gone.
  expect(after[1]!.id).toBe(d.slides[0]!.id)
  await expect(draftPanel(page).locator('[data-correct]')).toContainText('Described')
  const [q] = (await service.from('quiz_questions').select('id').eq('lesson_id', d.id)).data!
  expect(
    (await service.from('quiz_question_keys').select('key').eq('question_id', q!.id).single()).data!.key
      .correct_choice_id,
  ).toBe(d.choices[1]!.id)
})

test('a second tab that read the same version meets the conflict and keeps its text (E11-REQ-32)', async ({
  page,
  context,
}) => {
  const who = await newMember()
  const d = await draft(who.id)
  await signInAs(page, who)
  const other = await context.newPage()
  await Promise.all([page.goto(`/lessons/${d.id}/draft`), other.goto(`/lessons/${d.id}/draft`)])
  for (const tab of [page, other])
    await draftPanel(tab)
      .getByRole('button', { name: m('draft.edit'), exact: true })
      .click()

  await draftPanel(page)
    .getByRole('textbox', { name: m('draft.fieldLessonTitle'), exact: true })
    .fill('From the first tab')
  await draftPanel(page)
    .getByRole('button', { name: m('draft.save'), exact: true })
    .click()
  await expect(draftPanel(page).getByText(m('draft.saved'))).toBeVisible()

  const second = draftPanel(other)
  await second.getByRole('textbox', { name: m('draft.fieldLessonTitle'), exact: true }).fill('From the second tab')
  await second.getByRole('button', { name: m('draft.save'), exact: true }).click()
  await expect(second.getByRole('alert').filter({ hasText: m('draft.conflict') })).toBeVisible()
  await expect(second.getByRole('textbox', { name: m('draft.fieldLessonTitle'), exact: true })).toHaveValue(
    'From the second tab',
  )
  expect(await stored('lessons', { id: d.id })).toMatchObject({ title: 'From the first tab', version: 2 })

  // It saves on the new version.
  await second.getByRole('button', { name: m('draft.save'), exact: true }).click()
  await expect(second.getByText(m('draft.saved'))).toBeVisible()
  expect(await stored('lessons', { id: d.id })).toMatchObject({ title: 'From the second tab', version: 3 })
})

test('the draft view names what the lesson still lacks, and the preview opens the lesson as a learner reads it (E11-REQ-34, 35)', async ({
  page,
}) => {
  const who = await newMember()
  const noQuiz = await draft(who.id, { quiz: false })
  const whole = await draft(who.id)
  await signInAs(page, who)

  await page.goto(`/lessons/${noQuiz.id}/draft`)
  const rules = draftPanel(page).locator('[data-rule]')
  await expect(rules).toHaveCount(1)
  await expect(rules).toHaveAttribute('data-rule', 'lesson_has_quiz')
  await expect(rules).toHaveText(m('myLessons.ruleLessonHasQuiz'))

  await page.goto(`/lessons/${whole.id}/draft`)
  await expect(draftPanel(page).locator('[data-rule]')).toHaveCount(0)
  await expect(draftPanel(page)).toContainText(m('draft.ready'))
  await draftPanel(page)
    .getByRole('link', { name: m('draft.preview') })
    .click()
  await page.waitForURL(new RegExp(`/lessons/${whole.id}/1$`))
  await expect(page.getByText(m('lesson.preview'))).toBeVisible()
  // The exit returns to the draft screen.
  await page.getByRole('link', { name: m('draft.backToDraft') }).click()
  await page.waitForURL(new RegExp(`/lessons/${whole.id}/draft$`))
})

test('while Mây writes the form is read-only, and it is editable again when the run ends', async ({ page }) => {
  const who = await newMember()
  const d = await draft(who.id)
  await signInAs(page, who)
  await page.goto(`/lessons/${d.id}/draft`)
  const panel = draftPanel(page)
  await panel.getByRole('button', { name: m('draft.edit'), exact: true }).click()
  const title = panel.getByRole('textbox', { name: m('draft.fieldLessonTitle'), exact: true })
  await expect(title).toBeEditable()

  const chat = page.getByRole('region', { name: m('draft.chat') })
  const field = chat.getByRole('textbox', { name: m('companion.message') })
  // The answer that names the run waits for the tap on stop: an early tap must still stop the run.
  const tapped = Promise.withResolvers<void>()
  await page.route(
    '**/draft',
    async (route) => {
      const response = await route.fetch()
      await tapped.promise
      await route.fulfill({ response })
    },
    { times: 1 },
  )
  await field.fill('Reply slowly please')
  await field.press('Enter')
  await expect(chat.getByRole('button', { name: m('companion.stop') })).toBeVisible()
  await expect(title).not.toBeEditable()
  await expect(panel.getByText(m('draft.locked'))).toBeVisible()
  await expect(panel.getByRole('button', { name: m('draft.save'), exact: true })).toBeDisabled()
  await chat.getByRole('button', { name: m('companion.stop') }).click()
  tapped.resolve()
  await expect(title).toBeEditable()
})

// A slide's picture (E11 story 7): the file goes from the browser to storage and the server checks its bytes.
const PNG = 'supabase/seed-data/sample-slide.png'
const imageOf = async (lessonId: string) =>
  (await slidesOf(lessonId))[0] as unknown as { image?: { file_id: string; alt: string } }

test('an author uploads an image, describes it, sees it in the draft and the preview, and removes it (E11-REQ-60, 61, 65)', async ({
  page,
}) => {
  const who = await newMember()
  const d = await draft(who.id)
  await signInAs(page, who)
  await page.goto(`/lessons/${d.id}/draft`)
  const panel = draftPanel(page)
  await panel.getByRole('button', { name: m('draft.edit'), exact: true }).click()
  const form = panel.getByRole('form', { name: m('draft.editing') })
  const name = m('draft.slideName', { n: 1 })

  await form.getByLabel(m('draft.imageFile', { name })).setInputFiles(PNG)
  const alt = slideField(page, 1, m('draft.imageAlt'))
  await expect(alt).toBeVisible()
  // The description is required: a save without it is refused and the field is marked.
  await form.getByRole('button', { name: m('draft.save'), exact: true }).click()
  await expect(alt).toHaveAttribute('aria-invalid', 'true')
  expect((await imageOf(d.id)).image).toBeUndefined()
  await alt.fill('A small test picture')
  await form.getByRole('button', { name: m('draft.save'), exact: true }).click()
  await expect(panel.getByText(m('draft.saved'))).toBeVisible()

  const saved = (await imageOf(d.id)).image!
  expect(saved.alt).toBe('A small test picture')
  expect(await stored('files', { id: saved.file_id })).toMatchObject({
    purpose: 'slide_image',
    status: 'verified',
    created_by: who.id,
  })
  // The draft shows it from a signed link, with its description as the alternative text.
  const shown = panel.getByRole('img', { name: 'A small test picture' })
  await expect(shown).toBeVisible()
  expect(await shown.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  expect(await shown.getAttribute('src')).toContain('/storage/v1/object/sign/slide-images/')

  // The preview shows it too.
  await panel.getByRole('link', { name: m('draft.preview') }).click()
  await page.waitForURL(new RegExp(`/lessons/${d.id}/1$`))
  await expect(page.getByRole('img', { name: 'A small test picture' })).toBeVisible()
  await page.goBack()

  // Removing it keeps the slide.
  await draftPanel(page)
    .getByRole('button', { name: m('draft.edit'), exact: true })
    .click()
  await draftPanel(page)
    .getByRole('button', { name: m('draft.imageRemove', { name }) })
    .click()
  await draftPanel(page)
    .getByRole('button', { name: m('draft.save'), exact: true })
    .click()
  await expect(draftPanel(page).getByText(m('draft.saved'))).toBeVisible()
  expect((await slidesOf(d.id))[0]).toMatchObject({ id: d.slides[0]!.id, title: 'Slide A' })
  expect((await imageOf(d.id)).image).toBeUndefined()
})

test('copying a shared lesson takes the author to the new draft, and My lessons holds one start control (E11-REQ-20, 47)', async ({
  page,
}) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto('/profile')
  const section = page.getByRole('region', { name: m('myLessons.title') })
  await expect(section.getByRole('button', { name: m('draft.share') })).toHaveCount(1)
  const d = await draft(who.id)
  await update('lessons', { id: d.id }, { status: 'shared', shared_at: new Date().toISOString() })
  await page.reload()
  await expect(section.getByRole('button', { name: m('draft.share') })).toHaveCount(1)
  await section.getByRole('button', { name: m('myLessons.copyDraft') }).click()
  await page.waitForURL(/\/lessons\/[0-9a-f-]{36}\/draft$/)
  expect(page.url()).not.toContain(d.id)
  await expect(draftPanel(page)).toBeVisible()
})

test('an empty draft names no list that is not there; a written one does (E11-REQ-35)', async ({ page }) => {
  const who = await newMember()
  const empty = (await insert('lessons', { content_language: 'en', created_by: who.id })).id as string
  const written = await draft(who.id, { quiz: false })
  await signInAs(page, who)
  await page.goto(`/lessons/${empty}/draft`)
  await expect(draftPanel(page)).toBeVisible()
  await expect(page.getByText(m('draft.shareWait'))).toHaveCount(0)
  await expect(page.getByRole('heading', { name: m('draft.readyTitle') })).toHaveCount(0)
  await page.goto(`/lessons/${written.id}/draft`)
  await expect(page.getByText(m('draft.shareWait'))).toBeVisible()
  await expect(page.getByRole('heading', { name: m('draft.readyTitle') })).toBeVisible()
})

test('an author adds a reference by typing and one from a file, and finds both listed and stored (ADR-0051)', async ({
  page,
}) => {
  const who = await newMember()
  const d = await draft(who.id)
  await signInAs(page, who)
  await page.goto(`/lessons/${d.id}/draft`)
  const section = page.getByRole('region', { name: m('draft.references'), exact: true })
  const form = section.getByRole('form', { name: m('draft.referenceForm') })
  const title = form.getByRole('textbox', { name: m('draft.referenceTitle'), exact: true })
  const text = form.getByRole('textbox', { name: m('draft.referenceText'), exact: true })
  const save = form.getByRole('button', { name: m('draft.save'), exact: true })
  const stored = async () =>
    (
      await service
        .from('lesson_sources')
        .select('content')
        .eq('lesson_id', d.id)
        .eq('kind', 'reference')
        .order('created_at')
    ).data!.map((r) => r.content as { title: string; text: string })

  const typed = { title: `Typed ${crypto.randomUUID()}`, text: 'Say what you saw.' }
  await section.getByRole('button', { name: m('draft.referenceAdd') }).click()
  await title.fill(typed.title)
  await text.fill(typed.text)
  await save.click()
  await expect(section.getByRole('listitem').filter({ hasText: typed.title })).toBeVisible()

  const fromFile = { title: `guide-${crypto.randomUUID()}`, text: 'Then ask a question.' }
  await section.getByRole('button', { name: m('draft.referenceAdd') }).click()
  await form
    .getByLabel(m('draft.referenceFile'), { exact: true })
    .and(form.locator('input'))
    .setInputFiles({ name: `${fromFile.title}.txt`, mimeType: 'text/plain', buffer: Buffer.from(fromFile.text) })
  await expect(title).toHaveValue(fromFile.title)
  await expect(text).toHaveValue(fromFile.text)
  await save.click()
  await expect(section.getByRole('listitem').filter({ hasText: fromFile.title })).toBeVisible()
  expect(await stored()).toMatchObject([typed, fromFile])

  // The production build runs the reader of PDF files in a thread of its own.
  for (const [name, buffer] of [
    ['a.pdf', pdf([[['Read from the PDF', 700]]])],
    ['a.docx', docx(['Read from the DOCX'])],
  ] as const) {
    await section.getByRole('button', { name: m('draft.referenceAdd') }).click()
    await form
      .getByLabel(m('draft.referenceFile'), { exact: true })
      .and(form.locator('input'))
      .setInputFiles({ name, mimeType: 'application/octet-stream', buffer })
    await expect(text).toHaveValue(`Read from the ${name === 'a.pdf' ? 'PDF' : 'DOCX'}`)
    await form.getByRole('button', { name: m('draft.discard'), exact: true }).click()
  }
})

test('an author keeps what they typed when the reference was changed, then removed elsewhere (ADR-0051)', async ({
  page,
}) => {
  const who = await newMember()
  const d = await draft(who.id)
  const reference = await insert('lesson_sources', {
    lesson_id: d.id,
    kind: 'reference',
    content: { title: 'Handbook', text: 'Old text' },
  })
  await signInAs(page, who)
  await page.goto(`/lessons/${d.id}/draft`)
  const section = page.getByRole('region', { name: m('draft.references'), exact: true })
  const text = section.getByRole('textbox', { name: m('draft.referenceText'), exact: true })
  const save = section.getByRole('button', { name: m('draft.save'), exact: true })
  await section.getByRole('button', { name: m('draft.referenceEdit', { name: 'Handbook' }) }).click()
  await text.fill('What I just typed')
  await service
    .from('lesson_sources')
    .update({ content: { title: 'New handbook', text: 'Old text' } })
    .eq('id', reference.id)
  await service.from('lessons').update({ version: 40 }).eq('id', d.id)
  await save.click()
  await expect(section.getByRole('textbox', { name: m('draft.referenceTitle'), exact: true })).toHaveValue(
    'New handbook',
  )
  await expect(text).toHaveValue('What I just typed')

  await service.from('lesson_sources').delete().eq('id', reference.id)
  await service.from('lessons').update({ version: 50 }).eq('id', d.id)

  await save.click()
  await expect(section.getByText(m('draft.conflict'))).toBeVisible()
  await expect(text).toHaveValue('What I just typed')
  await save.click()
  await expect(section.getByRole('listitem').filter({ hasText: 'What I just typed' })).toBeVisible()
  await expect(section.getByRole('listitem')).toHaveCount(1)
})
