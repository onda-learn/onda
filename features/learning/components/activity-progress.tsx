import { useTranslations } from 'next-intl'

// One segment per activity, plus the same fact in words. With `hrefs` each segment opens its activity in any order.
// With `completed` a segment is mint when the server confirmed that activity. The current one is violet.
export function ActivityProgress({
  current,
  total,
  completed,
  hrefs,
  titles,
}: {
  current: number
  total: number
  completed?: boolean[]
  hrefs?: string[]
  titles?: (string | null)[]
}) {
  const t = useTranslations('lesson')
  return (
    <div className="mb-1 wide:mb-5">
      <div className="flex gap-1.5">
        {Array.from({ length: total }, (_, i) => {
          const isCurrent = i === current - 1
          const filled = completed ? completed[i] === true || isCurrent : i < current
          // Violet marks where the learner is, mint what is done, grey what is left.
          const bar = (
            <span
              className={`block h-[7px] rounded-full ${isCurrent ? 'bg-primary' : filled ? 'bg-progress' : 'bg-track'}`}
            />
          )
          const href = hrefs?.[i]
          const title = titles?.[i]
          return href ? (
            <a
              key={i}
              href={href}
              aria-label={title ? t('openActivityNamed', { n: i + 1, title }) : t('openActivity', { n: i + 1 })}
              aria-current={i === current - 1 ? 'step' : undefined}
              className="flex min-h-11 flex-1 items-center"
            >
              <span className="w-full">{bar}</span>
            </a>
          ) : (
            <span key={i} aria-hidden className="flex-1">
              {bar}
            </span>
          )
        })}
      </div>
      <p className="sr-only">{t('progress', { current, total })}</p>
    </div>
  )
}
