import Image from 'next/image'
import { useTranslations } from 'next-intl'

const CHIP =
  'pointer-events-none inline-flex min-h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-sm font-extrabold text-ink shadow-[0_2px_var(--color-lip)]'

function Icon({ src }: { src: string }) {
  return <Image src={src} alt="" width={20} height={20} unoptimized className="shrink-0" />
}

// The small solid chips that sit on a reef: the learning streak (a flame), then the stars. The picture says what the
// number is, so the chip shows no word; its meaning is text for assistive technology. A zero streak says nothing
// useful and reads cold, so its chip waits for the first learning day. With `pieces`, the count of reef pieces is text for
// assistive technology only (the reef shows it).
export function ReefChips({ stars, streak, pieces }: { stars: number; streak: number; pieces?: number }) {
  const t = useTranslations('ocean')
  return (
    <ul className="flex flex-wrap gap-2">
      {pieces !== undefined && (
        <li data-chip="pieces" className="sr-only">
          {t('pieces')}: {pieces}
        </li>
      )}
      {streak > 0 && (
        <li data-chip="streak" className={CHIP}>
          <Icon src="/rewards/streak.svg" />
          <span aria-hidden>{streak}</span>
          <span className="sr-only">{t('streak', { count: streak })}</span>
        </li>
      )}
      <li data-chip="stars" className={CHIP}>
        <Icon src="/rewards/star.svg" />
        <span aria-hidden>{stars}</span>
        <span className="sr-only">{t('stars', { count: stars })}</span>
      </li>
    </ul>
  )
}
