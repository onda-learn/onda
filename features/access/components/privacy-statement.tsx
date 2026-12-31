import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'

// Who can see a member's progress and My Ocean (ADR-0010, docs/features/learning-progress.md). One short line each.
export function PrivacyStatement({ backHref }: { backHref: string }) {
  const t = useTranslations('privacy')
  return (
    <>
      <ScreenHeading title={t('title')} />
      <div className="flex flex-col gap-3">
        <p>{t('mine')}</p>
        <p>{t('others')}</p>
        <p>{t('ocean')}</p>
        <p>{t('counts')}</p>
        <p>{t('operator')}</p>
      </div>
      <Footer>
        <PrimaryAction href={backHref}>{t('back')}</PrimaryAction>
      </Footer>
    </>
  )
}
