import { LessonSummary } from '@/features/learning/components/lesson-summary'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { summary } from './_data/summary'

export default function Page() {
  return (
    <ScreenShell exitHref="/studio/lessons">
      <LessonSummary summary={summary} lessonsHref="/studio/lessons" reviewHref="/studio/review" />
    </ScreenShell>
  )
}
