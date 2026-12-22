import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { contextLine, latestExchange, type Place, type ThreadItem } from '@/features/companion/chat-state'
import type { Choice } from '@/features/companion/quick-choices'
import { DialogTrigger } from '@/features/shared/components/ui/dialog'

const STEP = { video: 'stepVideo', quiz: 'stepQuiz', summary: 'stepSummary' } as const
const INTRO = { video: 'cardVideo', quiz: 'cardQuiz', summary: 'cardSummary' } as const
const LABEL = { explain: 'choiceExplain', another: 'choiceAnother', resume: 'choiceResume', alone: 'choiceAlone', rolePlay: 'choiceRolePlay', again: 'choiceAgain', end: 'choiceEnd' } as const

const choiceClass = 'min-h-11 flex-auto rounded-md border border-[#d2cefb] bg-surface px-3 py-2 text-sm font-bold leading-tight text-primary shadow-[0_2px_#d2cefb]'

// The expanded card: the latest exchange of the thread and up to two quick choices. The same thread fills the full-screen conversation,
// which the last control opens (the dialog trigger).
export function MayCard({
  place,
  items,
  choices,
  onChoose,
  onCollapse,
  ref,
}: {
  place: Place
  items: ThreadItem[]
  choices: Choice[]
  onChoose?: (choice: Choice) => void
  onCollapse: () => void
  ref?: React.Ref<HTMLElement>
}) {
  const t = useTranslations('companion')
  const { learner, may } = latestExchange(items)
  const label = (c: Choice) => (c.kind === 'reply' ? c.text : c.kind === 'hint' ? t('choiceHint', { n: c.n }) : t(LABEL[c.kind]))
  return (
    <aside ref={ref} aria-label={t('name')} className="rounded-xl border border-[#d9e7f5] bg-linear-125 from-[#e3f9f8] to-[#f1f1ff] p-3.5">
      <div className="flex items-center gap-2.5">
        <Image src="/brand/may.svg" alt="" width={48} height={48} unoptimized className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-lg font-bold leading-tight text-ink">
            {t('name')}
            <span className="rounded-sm bg-selected px-1.5 text-sm font-bold text-primary">{t('badge')}</span>
          </p>
          {/* The lesson title is already on the screen above the card. */}
          <p className="truncate text-sm text-muted">{contextLine([t(STEP[place.step]), place.position])}</p>
        </div>
        <button type="button" aria-expanded onClick={onCollapse} className="inline-flex min-h-11 shrink-0 items-center px-1 text-sm font-bold text-primary">
          {t('collapse')}
        </button>
      </div>
      <div aria-live="polite" className="mt-3 flex flex-col gap-2 text-base">
        {learner && <p className="ml-auto w-fit max-w-[95%] whitespace-pre-wrap break-words rounded-[15px_15px_3px_15px] bg-primary px-3.5 py-2 text-sm font-semibold text-white">{learner}</p>}
        <p className="whitespace-pre-wrap break-words rounded-[4px_16px_16px_16px] bg-surface px-3.5 py-3 text-ink">{learner || may ? may : t(INTRO[place.step])}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {choices.map((c) => (
          <button key={c.kind === 'reply' ? c.text : c.kind} type="button" data-choice onClick={() => onChoose?.(c)} className={`${choiceClass} ${c.kind === 'reply' ? 'w-full text-left' : ''}`}>
            {label(c)}
          </button>
        ))}
        <DialogTrigger asChild>
          <button type="button" className="min-h-11 w-full rounded-md px-3 py-2 text-sm font-bold text-primary">
            {t('openChat')}
          </button>
        </DialogTrigger>
      </div>
    </aside>
  )
}
