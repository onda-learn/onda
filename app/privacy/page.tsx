import { memberPage } from '@/features/access/components/member-page'
import { PrivacyStatement } from '@/features/access/components/privacy-statement'
import { ScreenShell } from '@/features/shared/components/screen-shell'

export default function Page() {
  return memberPage(() => (
    <ScreenShell nav={{ current: 'me' }}>
      <PrivacyStatement backHref="/profile" />
    </ScreenShell>
  ))
}
