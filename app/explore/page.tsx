import { memberPage } from '@/features/access/components/member-page'
import { Unavailable } from '@/features/access/components/unavailable'
import { ExploreView } from '@/features/learning/components/explore-view'
import { loadCoursesAction } from '@/features/learning/actions/list-fetch-actions'
import { listCoursesPage } from '@/features/learning/services/list-pages'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// Explore: every course the member can read, as cover cards with a search by title (E13-REQ-30, 31).
// The server reads the first page; the view asks for the rest and for searches.
export default async function Page() {
  return memberPage(async ({ client, memberId }) => {
    const courses = await listCoursesPage(client, memberId, { search: '', after: null })
    if (!courses.success) return <Unavailable />
    return (
      <ScreenShell nav={{ current: 'explore' }} width="wide">
        <ExploreView first={courses.data} load={loadCoursesAction} />
      </ScreenShell>
    )
  })
}
