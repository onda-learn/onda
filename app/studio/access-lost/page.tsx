import { AccessLostView } from '@/features/access/components/access-lost-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'

export default function Page() {
  return (
    <ScreenShell>
      <AccessLostView lessonsHref="/studio/lessons" />
    </ScreenShell>
  )
}
