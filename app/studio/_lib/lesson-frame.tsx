import { useTranslations } from 'next-intl'
import { LessonAuthorNote } from '@/features/lessons/components/lesson-author-note'
import { QuietAction } from '@/features/shared/components/actions'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { StateNotice } from '@/features/shared/components/state-notice'

const leftKey = { video: 'leftVideo', slides: 'leftSlides', quiz: 'leftQuiz' } as const

export function LessonFrame({
  kind,
  state,
  courseHref = '/studio/course-map',
  children,
}: {
  kind: keyof typeof leftKey | 'summary'
  state: string
  // Null for a lesson outside every course, or for one whose course is not known.
  courseHref?: string | null
  children: React.ReactNode
}) {
  const t = useTranslations('lesson')
  const draft = useTranslations('draft')
  const review = useTranslations('lessonReview')
  const shell = useTranslations('shell')
  const preview = state === 'preview'
  return (
    <ScreenShell
      width={kind === 'video' ? 'media' : 'column'}
      exitHref={preview ? '/studio/draft?state=draft-tab' : (courseHref ?? '/studio/lessons')}
      exitLabel={preview ? draft('backToDraft') : courseHref ? shell('course') : undefined}
    >
      {(state === 'admin' || state === 'by-member' || state === 'not-reviewed') && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
          <LessonAuthorNote author={{ displayName: 'Lan', avatar: 'turtle' }} notReviewed={state === 'not-reviewed'} />
          {state === 'admin' && (
            <QuietAction href="/studio/lesson-review?state=published">{review('open')}</QuietAction>
          )}
        </div>
      )}
      {kind !== 'summary' && preview && <StateNotice>{t('preview')}</StateNotice>}
      {kind !== 'summary' && state === 'left' && <StateNotice>{t(leftKey[kind])}</StateNotice>}
      {children}
    </ScreenShell>
  )
}
