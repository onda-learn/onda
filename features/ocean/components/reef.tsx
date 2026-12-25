import { sceneMarkup } from '@/features/ocean/scenes/scene-markup'
import type { Island } from '@/features/ocean/services/islands'
import type { TreasureId } from '@/features/ocean/services/treasures'

// One island scene, drawn inline so CSS can move each piece (the artwork is a trusted repository asset).
// `compact` is the home picture and `full` the large My Ocean picture: both move. `thumb` is a finished island: still.
// Decorative: the text beside the reef states every count and change (E06-REQ-05.2). Nothing here takes a pointer,
// holds text or a control. The piece at `island.grownSlot` grows in once, when the page opens (E06-REQ-07.2).
// `visitorKey` (member and day) draws the visitors that take the creature spots: the same on every screen, all day.
export function Reef({
  island,
  visitorKey,
  size = 'full',
  treasures,
}: {
  island: Island
  visitorKey: string
  size?: 'compact' | 'full' | 'thumb'
  treasures?: TreasureId[]
}) {
  const live = size !== 'thumb'
  const seed = `${visitorKey}|${island.number}`
  const html = sceneMarkup(island.scene, {
    filled: island.filled,
    grownSlot: live ? island.grownSlot : null,
    uid: `${size}-${island.number}`,
    seed,
    treasures: live ? treasures : undefined,
  })
  return (
    <div
      aria-hidden
      data-reef={size}
      data-island={island.number}
      data-scene={island.scene}
      className={`pointer-events-none relative aspect-[16/10] overflow-hidden rounded-xl @container [&>svg]:block [&>svg]:size-full ${live ? 'island-live' : ''}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
