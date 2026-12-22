import Image from 'next/image'
import { useTranslations } from 'next-intl'
import type { MayStep } from '@/features/companion/chat-state'

const LINE = { video: 'askVideo', quiz: 'askQuiz', summary: 'askSummary' } as const

// The one row a lesson step shows for Mây. It is a plain button: the caller makes it open the conversation (a dialog trigger).
export function MayInvitation({ step, ...props }: { step: MayStep } & React.ComponentProps<'button'>) {
  const t = useTranslations('companion')
  return (
    <button
      type="button"
      {...props}
      className="flex min-h-14 w-full items-center gap-3 rounded-lg bg-linear-110 from-[#dff9f7] to-[#f1efff] px-3 py-2 text-left motion-safe:active:translate-y-0.5"
    >
      <Image src="/brand/may.svg" alt="" width={44} height={44} unoptimized className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold">{t('askTitle')}</span>
        <span className="block text-sm text-muted">{t(LINE[step])}</span>
      </span>
      <span aria-hidden className="text-xl font-bold text-primary">›</span>
    </button>
  )
}
