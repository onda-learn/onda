import { Unavailable, memberPage } from '@/features/access/components/member-page'
import { LessonList } from '@/features/learning/components/lesson-list'
import { listLessons } from '@/features/learning/services/lesson-reads'
import { Avatar } from '@/features/shared/components/avatar'
import { QuietAction } from '@/features/shared/components/actions'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { getTranslations } from 'next-intl/server'

// Shows no overdue work or reminder (INV-1). A member opens any listed lesson directly (INV-2).
export default async function Page() {
  const t = await getTranslations()
  return memberPage(async ({ client, memberId, profile }) => {
    const lessons = await listLessons(client, memberId)
    if (!lessons.success) return <Unavailable />
    return (
      <ScreenShell>
        <LessonList courses={lessons.data.courses} otherLessons={lessons.data.otherLessons} />
        <div className="mt-6 flex flex-wrap gap-2">
          <QuietAction href="/ocean">{t('ocean.link')}</QuietAction>
          <QuietAction href="/review">{t('review.tag')}</QuietAction>
          <QuietAction href="/profile">
            <span className="mr-2">
              <Avatar avatar={profile.avatar} displayName={profile.display_name ?? ''} size={32} />
            </span>
            {t('profile.title')}
          </QuietAction>
        </div>
      </ScreenShell>
    )
  })
}
