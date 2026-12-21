import Image from 'next/image'
import type { Coral } from '@/features/ocean/services/build-ocean-view'

// Corals fill rows, oldest first, so a new one lands after the last. Few corals sit big in 3 columns;
// more switch to 5 so they stay readable. Nothing is hidden: the reef grows taller, with no cap.
// ponytail: tested to 120 corals; a reef beyond a few hundred scrolls long, add a denser tier if it happens.
export const columnsFor = (count: number) => (count <= 12 ? 3 : 5)

// Decorative: the text beside the reef states every count and change (E06-REQ-05.2).
export function Reef({ corals }: { corals: Coral[] }) {
  const columns = columnsFor(corals.length)
  return (
    <div aria-hidden className="overflow-hidden rounded-xl bg-linear-to-b from-[#22ced6] to-[#125184]">
      <div className="flex min-h-44 flex-wrap content-end items-end justify-center px-[6%] pt-6">
        {corals.map((c, i) => (
          <Image
            key={c.lessonId}
            src={c.art}
            alt=""
            width={120}
            height={120}
            unoptimized
            className={`h-auto ${i >= columns ? '-mt-4' : ''}`}
            style={{ width: `${100 / columns}%` }}
          />
        ))}
      </div>
      <div className="h-5 bg-[#f4dca4]" />
    </div>
  )
}
