import { redirect } from 'next/navigation'
import { memberPage } from '@/features/access/components/member-page'
import { Unavailable } from '@/features/access/components/unavailable'
import { MemberNotFound, VisitOceanView, VisitorTreasures } from '@/features/ocean/components/visit-ocean-view'
import { getMemberOcean } from '@/features/ocean/services/member-reads'
import { reefFloorOf } from '@/features/ocean/services/treasures'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// Another member's ocean: the reef and opened treasures only (E06-REQ-15, 16.1).
export default async function Page({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId: id } = await params
  return memberPage(async ({ client, memberId }) => {
    if (id.toLowerCase() === memberId) redirect('/ocean')
    const visit = await getMemberOcean(client, id)
    if (!visit.success) {
      if (visit.error !== 'not_found') return <Unavailable />
      return (
        <ScreenShell nav={{ current: 'members' }}>
          <MemberNotFound backHref="/members" />
        </ScreenShell>
      )
    }
    const { name, avatar, pieces, visitorKey, treasures } = visit.data
    return (
      <ScreenShell nav={{ current: 'members' }} width="wide">
        <VisitOceanView
          name={name}
          avatar={avatar}
          pieces={pieces}
          visitorKey={visitorKey}
          treasures={reefFloorOf(treasures)}
          collection={<VisitorTreasures items={treasures.toReversed()} retryHref={`/members/${id}`} />}
          backHref="/members"
        />
      </ScreenShell>
    )
  })
}
