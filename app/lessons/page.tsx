import { memberPage } from '@/features/access/components/member-page'
import { Unavailable } from '@/features/access/components/unavailable'
import { LessonSearchList } from '@/features/learning/components/lesson-search-list'
import { loadLessonsAction } from '@/features/learning/actions/list-fetch-actions'
import { listLessonsPage } from '@/features/learning/services/list-pages'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The Lessons tab: one flat, searchable list of every lesson the member can read, each naming its courses (E13-REQ-33, 34).
// The server reads the first page; the list asks for the rest and for searches.
// A member opens any listed lesson directly (INV-2).
export default async function Page() {
  return memberPage(async ({ client, memberId }) => {
    const lessons = await listLessonsPage(client, memberId, { search: '', after: null })
    if (!lessons.success) return <Unavailable />
    return (
      <ScreenShell nav={{ current: 'lessons' }} width="wide">
        <LessonSearchList first={lessons.data} load={loadLessonsAction} />
      </ScreenShell>
    )
  })
}
