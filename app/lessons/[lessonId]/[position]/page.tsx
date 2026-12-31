import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { z } from 'zod'
import { MayProvider } from '@/features/companion/components/may-provider'
import { mayForLesson } from '@/features/companion/services/may-for-lesson'
import { memberPage } from '@/features/access/components/member-page'
import { ActivityLabel } from '@/features/learning/components/activity-label'
import { ActivityProgress } from '@/features/learning/components/activity-progress'
import { LessonSlidesActivity } from '@/features/learning/components/lesson-slides-activity'
import { LessonQuizActivity } from '@/features/learning/components/lesson-quiz-activity'
import { LessonVideoActivity } from '@/features/learning/components/lesson-video-activity'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import type { VideoLesson } from '@/features/learning/components/lesson-video-view'
import { getCaptions } from '@/features/learning/services/caption-reads'
import { leftAfter, nextTarget, resumeTarget, type Left } from '@/features/learning/resume'
import { drawQuestions } from '@/features/learning/services/draw-questions'
import { courseOfLesson } from '@/features/learning/services/learner-courses'
import { openLesson } from '@/features/learning/services/open-lesson'
import { isAdminNow } from '@/features/lessons/services/lesson-review'
import { LessonAuthorNote } from '@/features/lessons/components/lesson-author-note'
import { QuietAction } from '@/features/shared/components/actions'
import { imageUrlsBySlide } from '@/features/learning/services/slide-image-reads'
import { videoUrlOfActivity } from '@/server/privileged/lesson-videos-server'
import { fail } from '@/server/result'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { StateNotice } from '@/features/shared/components/state-notice'

type Props = {
  params: Promise<{ lessonId: string; position: string }>
  searchParams: Promise<{ q?: string | string[]; draw?: string | string[]; left?: string; from?: string }>
}

// One activity of a lesson, at the position in the URL. Any activity opens in any order (E01-REQ-14.1).
// A Quiz URL also holds its draw and the question, so a reload and Back keep the same questions.
export default async function Page({ params, searchParams }: Props) {
  const { lessonId, position } = await params
  const { q, draw, left, from } = await searchParams
  const t = await getTranslations('lesson')
  const td = await getTranslations('draft')
  const tr = await getTranslations('lessonReview')
  const ts = await getTranslations('shell')
  return memberPage(async ({ client, memberId }) => {
    const found = await openLesson(client, memberId, lessonId)
    if (!found.success) return lessonFailure(found.error)
    const view = found.data

    const n = view.activities.length
    const pos = /^\d+$/.test(position) ? Number(position) : 0
    const at = (i: number) => `/lessons/${lessonId}/${i}`
    // An update can remove steps while a learner is on one, so a place past the end leads on.
    if (n > 0 && pos > n) {
      const resume = resumeTarget(view.activities, view.completed)
      redirect(resume.kind === 'activity' ? at(resume.position) : `/lessons/${lessonId}/summary`)
    }
    const activity = view.activities[pos - 1]
    if (!activity) return lessonFailure('not_found')

    const done = new Set(view.completed)
    const next = nextTarget(view.activities, done, pos)
    const nextHref = next.kind === 'activity' ? at(next.position) : `/lessons/${lessonId}/summary`
    // Continue to a summary that would send the learner back says what is left instead. A preview saves nothing.
    const whatIsLeft = (complete: boolean): Left | undefined => {
      const place = view.preview ? null : leftAfter(view.activities, done, pos, complete)
      if (place === null) return
      return { kind: view.activities[place - 1]!.kind, here: place === pos }
    }
    // An optional activity still open can be skipped.
    const skipHref = activity.isOptional && !done.has(activity.id) ? nextHref : undefined
    const header: VideoLesson = {
      lessonTitle: view.title,
      videoTitle: activity.title ?? view.title,
      hint: view.goal || undefined,
      activityIndex: pos,
      activityCount: n,
      completed: view.activities.map((a) => done.has(a.id)),
      activityHrefs: view.activities.map((_, i) => at(i + 1)),
      activityTitle: activity.title,
      activityDescription: activity.description,
      activityTitles: view.activities.map((a) => a.title),
      activityOptional: activity.isOptional,
    }
    // An empty Quiz draws nothing: it is not found below, with no redirect.
    let questions: typeof activity.questions = []
    let drawId = ''
    if (activity.kind === 'quiz' && activity.questions.length > 0) {
      const parsed = z.uuid().safeParse(draw)
      if (!parsed.success) redirect(`${at(pos)}?draw=${crypto.randomUUID()}${left === '1' ? '&left=1' : ''}`)
      drawId = parsed.data
      questions = drawQuestions(activity.questions, activity.questionsShown, drawId)
    }
    // An admin reading a member's update cannot start a run on it, so Mây is not offered there.
    const theirs = view.preview && !view.isAuthor
    const may = theirs ? null : await mayForLesson(client, memberId, view, questions)
    // The screen is wrapped only when Mây is there, so a lesson without a model renders as before.
    const withMay = (screen: React.ReactNode) => (may ? <MayProvider {...may}>{screen}</MayProvider> : screen)
    // A member's own draft is previewed from the draft screen, and an admin previews a member's update from its review.
    const courseId = view.preview ? null : await courseOfLesson(client, lessonId)
    const exit = !view.preview
      ? courseId
        ? { exitHref: `/courses/${courseId}`, exitLabel: ts('course') }
        : { exitHref: '/lessons' }
      : theirs
        ? { exitHref: `/lessons/${lessonId}/review`, exitLabel: tr('open') }
        : { exitHref: `/lessons/${lessonId}/draft`, exitLabel: td('backToDraft') }
    const preview = view.preview && <StateNotice>{t('preview')}</StateNotice>
    // An admin reaches the review screen from any lesson, and removes a published lesson there (E11-REQ-55).
    const admin = !view.preview && (await isAdminNow(client, memberId))
    const byline = (view.author || view.notReviewed || admin) && (
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
        <LessonAuthorNote author={view.author} notReviewed={view.notReviewed} />
        {admin && <QuietAction href={`/lessons/${lessonId}/review`}>{tr('open')}</QuietAction>}
      </div>
    )
    // Continue from the last quiz brought the learner back here: say why, calmly, in one sentence.
    const leftNotice = left === '1' && (
      <StateNotice>
        {t(activity.kind === 'video' ? 'leftVideo' : activity.kind === 'slides' ? 'leftSlides' : 'leftQuiz')}
      </StateNotice>
    )
    // The news of an update stands in the place of the other notices.
    const notices = view.updatedSince ? (
      <StateNotice>{t('updatedSince')}</StateNotice>
    ) : (
      <>
        {preview}
        {leftNotice}
      </>
    )

    if (activity.kind === 'video') {
      // The manual action opens the next quiz, or goes on when no quiz follows (E01-REQ-07.1). A quiz still
      // open comes first, so a finished one does not hide it.
      const quizzes = view.activities.filter((a, i) => i >= pos && a.kind === 'quiz')
      const openQuiz = quizzes.find((a) => !done.has(a.id))
      const nextQuiz = (done.has(activity.id) ? undefined : openQuiz) ?? quizzes[0]
      // A new link is signed on each visit. Without one, the player shows its error state.
      const upload =
        activity.video?.source === 'upload'
          ? await videoUrlOfActivity(client, memberId, activity.id)
          : fail('not_found')
      return withMay(
        <ScreenShell {...exit} width="media">
          {byline}
          {notices}
          <LessonVideoActivity
            // An update can put another step in this place.
            key={activity.id}
            lesson={header}
            url={activity.video?.source === 'link' ? activity.video.url : upload.success ? upload.data : null}
            signed={upload.success}
            activityId={activity.id}
            captions={await getCaptions(client, activity.id)}
            quizHref={nextQuiz && at(nextQuiz.position)}
            nextHref={nextHref}
            finish={{ complete: whatIsLeft(true), incomplete: whatIsLeft(done.has(activity.id)) }}
            nextIsVideo={next.kind === 'activity' && view.activities[next.position - 1]?.kind === 'video'}
            quizDone={!done.has(activity.id) && quizzes.length > 0 && !openQuiz}
            reviewHref={from === 'review' ? '/review/daily' : undefined}
          />
        </ScreenShell>,
      )
    }

    if (activity.kind === 'slides') {
      if (activity.slides.length === 0) return lessonFailure('not_found')
      const imageUrls = await imageUrlsBySlide(client, memberId, lessonId, activity.slides)
      return withMay(
        <ScreenShell {...exit}>
          {byline}
          {notices}
          <LessonSlidesActivity
            key={activity.id}
            lesson={header}
            slides={activity.slides}
            activityId={activity.id}
            nextHref={nextHref}
            skipHref={skipHref}
            left={whatIsLeft(true)}
            imageUrls={imageUrls}
          />
        </ScreenShell>,
      )
    }

    if (questions.length === 0) return lessonFailure('not_found')
    // The question comes from the URL, not from the attempts: a refresh after Check must not move the learner on.
    const asked = Number(Array.isArray(q) ? q[0] : q)
    const index = Number.isInteger(asked) && asked >= 1 && asked <= questions.length ? asked - 1 : 0
    const question = questions[index]!
    const replay = view.activities.findLast((a, i) => i < pos - 1 && a.kind !== 'quiz')
    return withMay(
      <ScreenShell {...exit}>
        {byline}
        {notices}
        <ActivityProgress
          current={pos}
          total={n}
          completed={header.completed}
          hrefs={header.activityHrefs}
          titles={header.activityTitles}
        />
        {/* The title alone, so the question stays in view on a phone. Not a heading: the question is the h1. */}
        <ActivityLabel as="p" title={activity.title} isOptional={activity.isOptional} className="mb-3" />
        <LessonQuizActivity
          // A new draw of the same Quiz starts afresh, even on the same question.
          key={`${drawId}:${question.id}`}
          mode="practice"
          questionId={question.id}
          prompt={question.prompt}
          choices={question.choices}
          questionIndex={index + 1}
          questionCount={questions.length}
          activityId={activity.id}
          replayHref={at(replay ? replay.position : 1)}
          nextHref={index + 1 < questions.length ? `${at(pos)}?draw=${drawId}&q=${index + 2}` : nextHref}
          skipHref={skipHref}
          finish={
            index + 1 < questions.length ? undefined : { complete: whatIsLeft(true), incomplete: whatIsLeft(false) }
          }
        />
      </ScreenShell>,
    )
  })
}
