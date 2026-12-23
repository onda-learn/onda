import { useTranslations } from 'next-intl'

export type VideoSlotState = 'ready' | 'loading' | 'error'

// The frame of the video. With the real player as `children`, the player fills it and the loading and error
// marks cover it. Without one, it is a static stand-in with the same layout (the studio mock).
export function VideoSlot({
  title,
  state,
  children,
}: {
  title: string
  state: VideoSlotState
  children?: React.ReactNode
}) {
  const t = useTranslations('lesson')
  return (
    <div
      role={children ? 'group' : 'img'}
      aria-label={t('videoLabel', { title })}
      className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-xl bg-player text-white"
    >
      {children && <div className="absolute inset-0">{children}</div>}
      {state === 'ready' && !children && (
        <span aria-hidden className="grid size-14 place-items-center rounded-full bg-surface/15 text-xl">
          ▶
        </span>
      )}
      {state === 'loading' && (
        <span
          aria-hidden
          className="pointer-events-none relative size-10 rounded-full border-4 border-white/30 border-t-white motion-safe:animate-spin"
        />
      )}
      {state === 'error' && (
        <span aria-hidden className="relative grid size-full place-items-center bg-player text-xl">
          !
        </span>
      )}
    </div>
  )
}
