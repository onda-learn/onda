import { useTranslations } from 'next-intl'
import { QuietAction } from '@/features/shared/components/actions'
import { Card } from '@/features/shared/components/ui/card'

// The offer of today's review, on the home page and on Review. It shows no number of waiting items (E09-REQ-20) and
// leaves the primary color to the card that says what to learn.
export function ReviewInvite({ href }: { href: string }) {
  const t = useTranslations('dailyReview')
  return (
    <Card asChild className="mb-6 border-2 border-line p-4 shadow-[0_3px_var(--color-lip)] wide:col-start-2">
      <section aria-labelledby="review-invite-title">
        <h2 id="review-invite-title" className="text-lg font-extrabold leading-tight">
          {t('inviteTitle')}
        </h2>
        <p className="mt-1 text-base text-muted">{t('inviteBody')}</p>
        <div className="mt-2">
          <QuietAction href={href} describedBy="review-invite-title">
            {t('start')}
          </QuietAction>
        </div>
      </section>
    </Card>
  )
}
