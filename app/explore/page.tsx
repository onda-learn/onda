import { memberPage } from '@/features/access/components/member-page'
import { Unavailable } from '@/features/access/components/unavailable'
import { ExploreView } from '@/features/learning/components/explore-view'
import { listExplore } from '@/features/learning/services/explore-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// Explore: every course the member can read, as cover cards with a search by title (E13-REQ-30, 31).
export default async function Page() {
  return memberPage(async ({ client, memberId }) => {
    const courses = await listExplore(client, memberId)
    if (!courses.success) return <Unavailable />
    return (
      <ScreenShell nav={{ current: 'explore' }} width="wide">
        <ExploreView courses={courses.data} />
      </ScreenShell>
    )
  })
}
