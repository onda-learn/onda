import { useTranslations } from 'next-intl'

// One segment per activity, plus the same fact in words.
export function ActivityProgress({ current, total }: { current: number; total: number }) {
  const t = useTranslations('lesson')
  return (
    <div className="mb-5">
      <div aria-hidden className="flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-[7px] flex-1 rounded-full ${i < current ? 'bg-[#1bc3a9]' : 'bg-[#e9eaf7]'}`} />
        ))}
      </div>
      <p className="mt-2 text-sm font-semibold text-muted">{t('progress', { current, total })}</p>
    </div>
  )
}
