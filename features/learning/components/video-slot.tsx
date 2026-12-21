import { useTranslations } from 'next-intl'

export type VideoSlotState = 'ready' | 'loading' | 'error'

// A static stand-in with the layout of the real player, which arrives with the one video component.
export function VideoSlot({ title, state }: { title: string; state: VideoSlotState }) {
  const t = useTranslations('lesson')
  return (
    <div
      role="img"
      aria-label={t('videoLabel', { title })}
      className="grid aspect-video w-full place-items-center overflow-hidden rounded-[22px] bg-[#151e48] text-white"
    >
      {state === 'ready' && <span aria-hidden className="grid size-14 place-items-center rounded-full bg-white/15 text-2xl">▶</span>}
      {state === 'loading' && <span aria-hidden className="size-10 rounded-full border-4 border-white/30 border-t-white motion-safe:animate-spin" />}
      {state === 'error' && <span aria-hidden className="text-3xl">!</span>}
    </div>
  )
}
