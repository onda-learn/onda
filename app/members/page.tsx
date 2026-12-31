import { memberPage } from '@/features/access/components/member-page'
import { MemberList } from '@/features/ocean/components/member-list'
import { getMemberList } from '@/features/ocean/services/member-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// Everyone who learns here, with their treasures (E06-REQ-14).
export default async function Page() {
  return memberPage(async ({ client, memberId }) => {
    const people = await getMemberList(client, memberId)
    return (
      <ScreenShell nav={{ current: 'members' }}>
        <MemberList
          members={
            people.success ? people.data.map((m) => ({ ...m, href: m.isYou ? '/ocean' : `/members/${m.id}` })) : null
          }
          retryHref="/members"
        />
      </ScreenShell>
    )
  })
}
