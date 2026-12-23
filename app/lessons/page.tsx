import { memberPage } from '@/features/access/components/member-page'
import { Unavailable } from '@/features/access/components/unavailable'
import { LessonSearchList } from '@/features/learning/components/lesson-search-list'
import { listSearchLessons } from '@/features/learning/services/lesson-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The Lessons tab: one flat, searchable list of every lesson the member can read, each naming its courses (E13-REQ-33, 34).
// A member opens any listed lesson directly (INV-2).
export default async function Page() {
  return memberPage(async ({ client, memberId }) => {
    const lessons = await listSearchLessons(client, memberId)
    if (!lessons.success) return <Unavailable />
    return (
      <ScreenShell nav={{ current: 'lessons' }} width="wide">
        <LessonSearchList lessons={lessons.data} />
      </ScreenShell>
    )
  })
}
