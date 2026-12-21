import { Unavailable, memberPage } from '@/features/access/components/member-page'
import { LessonList } from '@/features/learning/components/lesson-list'
import { listLessons } from '@/features/learning/services/lesson-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The Lessons tab: every course and lesson, grouped (E06-REQ-09.2). A member opens any listed lesson directly (INV-2).
export default async function Page() {
  return memberPage(async ({ client, memberId }) => {
    const list = await listLessons(client, memberId)
    if (!list.success) return <Unavailable />
    return (
      <ScreenShell nav={{ current: 'lessons' }} width="wide">
        <LessonList courses={list.data.courses} otherLessons={list.data.otherLessons} />
      </ScreenShell>
    )
  })
}
