import { memberPage } from '@/features/access/components/member-page'
import { PairScreen } from '@/features/agent-access/components/pair-screen'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// Takes no query parameter: the member types the code their agent showed.
export default function Page() {
  return memberPage(
    ({ profile }) => (
      <ScreenShell nav={{}}>
        <PairScreen name={profile.display_name ?? ''} />
      </ScreenShell>
    ),
    'pair',
  )
}
