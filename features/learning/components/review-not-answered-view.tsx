import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'

// A review question the member never answered. The lesson is still there.
export function ReviewNotAnsweredView({ lessonHref }: { lessonHref: string }) {
  const t = useTranslations('review')
  return (
    <>
      <Mascot size={88} />
      <ScreenHeading title={t('notAnswered')} />
      <Footer>
        <PrimaryAction href={lessonHref}>{t('openLesson')}</PrimaryAction>
      </Footer>
    </>
  )
}
