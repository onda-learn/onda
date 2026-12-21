import { PrivacyStatement } from '@/features/access/components/privacy-statement'
import { ScreenShell } from '@/features/shared/components/screen-shell'

export default function Page() {
  return (
    <ScreenShell nav={{ current: 'me', base: '/studio' }}>
      <PrivacyStatement backHref="/studio/profile" />
    </ScreenShell>
  )
}
