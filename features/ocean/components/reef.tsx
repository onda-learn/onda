import Image from 'next/image'
import type { Coral } from '@/features/ocean/services/build-ocean-view'

// Corals fill rows, oldest first, so a new one lands after the last. Few corals sit big in 3 columns;
// more switch to 5 so they stay readable. Nothing is hidden: the reef grows taller, with no cap.
// ponytail: tested to 120 corals; a reef beyond a few hundred scrolls long, add a denser tier if it happens.
export const columnsFor = (count: number) => (count <= 12 ? 3 : 5)

// The compact reef on the home page shows the newest corals in one row; My Ocean shows them all.
export const COMPACT_CORALS = 4

// Decorative moving things. Each starts mid-cycle (negative delay) so the scene is alive on arrival.
const RAYS = [
  { left: '8%', width: '16%', rotate: '14deg', delay: '-3s', duration: '13s' },
  { left: '44%', width: '12%', rotate: '10deg', delay: '-8s', duration: '17s' },
  { left: '74%', width: '18%', rotate: '16deg', delay: '-5s', duration: '15s' },
]
const BUBBLES = [
  { left: '14%', size: 8, delay: '-1s', duration: '9s' },
  { left: '31%', size: 5, delay: '-6s', duration: '11s' },
  { left: '52%', size: 10, delay: '-3s', duration: '12s' },
  { left: '68%', size: 6, delay: '-8s', duration: '9s' },
  { left: '86%', size: 9, delay: '-4s', duration: '13s' },
]
// `back` swims right to left. `top` is in px so the fish stay near the surface of a tall reef.
const FISH = [
  { src: 'fish-1', top: 18, delay: '-9s', duration: '38s', back: false },
  { src: 'fish-2', top: 52, delay: '-26s', duration: '30s', back: true },
  { src: 'fish-3', top: 92, delay: '-2s', duration: '44s', back: false },
]

// Decorative: the text beside the reef states every count and change (E06-REQ-05.2). Nothing here takes a pointer,
// holds text or a control. `growLessonId` names one coral that grows in once, when the page opens (E06-REQ-07.2).
export function Reef({ corals, size = 'full', growLessonId }: { corals: Coral[]; size?: 'compact' | 'full'; growLessonId?: string }) {
  const compact = size === 'compact'
  const columns = compact ? COMPACT_CORALS : columnsFor(corals.length)
  const shown = compact ? corals.slice(-COMPACT_CORALS) : corals
  const rays = compact ? RAYS.slice(0, 2) : RAYS
  const bubbles = compact ? BUBBLES.slice(0, 3) : BUBBLES
  const fish = compact ? FISH.slice(0, 2) : FISH
  return (
    <div
      aria-hidden
      data-reef={size}
      className="pointer-events-none relative overflow-hidden rounded-xl bg-linear-to-b from-[#22ced6] to-[#125184] @container"
    >
      {rays.map((r, i) => (
        <span key={i} className="absolute -top-4 bottom-0 rotate-(--ray-turn)" style={{ left: r.left, width: r.width, '--ray-turn': r.rotate } as React.CSSProperties}>
          <span
            className="block size-full animate-ray-drift bg-linear-to-b from-white/50 to-transparent"
            style={{ animationDelay: r.delay, animationDuration: r.duration }}
          />
        </span>
      ))}
      {fish.map((f) => (
        <span key={f.src} className="absolute left-0 animate-fish-swim" style={{ top: f.top, animationDelay: f.delay, animationDuration: f.duration, animationDirection: f.back ? 'reverse' : 'normal' }}>
          <span className={`block h-5 w-9 bg-contain bg-no-repeat ${f.back ? '-scale-x-100' : ''}`} style={{ backgroundImage: `url(/my-ocean/${f.src}.svg)` }} />
        </span>
      ))}
      <div className={`relative flex content-end items-end justify-center px-[6%] pt-6 ${compact ? 'h-36' : 'min-h-44 flex-wrap'}`}>
        {shown.map((c, i) => (
          <span key={c.lessonId} className={`block origin-bottom ${!compact && i >= columns ? '-mt-4' : ''} ${c.lessonId === growLessonId ? 'animate-coral-grow' : ''}`} style={{ width: `${100 / columns}%` }}>
            <Image
              src={c.art}
              alt=""
              width={120}
              height={120}
              unoptimized
              className="h-auto w-full origin-bottom animate-coral-sway"
              style={{ animationDelay: `${-(i % 5) * 1.3}s`, animationDuration: `${5 + (i % 3)}s` }}
            />
          </span>
        ))}
      </div>
      <div className="relative h-5 bg-[#f4dca4]" />
      {bubbles.map((b, i) => (
        <span
          key={i}
          className="absolute bottom-5 animate-bubble-rise rounded-full border border-white/70 bg-white/25"
          style={{ left: b.left, width: b.size, height: b.size, animationDelay: b.delay, animationDuration: b.duration }}
        />
      ))}
    </div>
  )
}
