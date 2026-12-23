import { SCENE_NAMES, SCENE_SLOTS } from '@/features/ocean/scenes/scene-svg.generated'

export type SceneName = (typeof SCENE_NAMES)[number]

// The scenes in the order a learner fills them, and the pieces each one holds. Both come from the artwork.
export const SCENE_ORDER = SCENE_NAMES
export const SLOTS: Record<SceneName, number> = SCENE_SLOTS

// `number` counts from 1. `filled` slots are shown, in slot order. `grownSlot` is the slot of the piece just earned.
export type Island = { number: number; scene: SceneName; filled: number; grownSlot: number | null }

// Pieces, one per lesson, oldest first, fill islands in scene order, then the cycle repeats. Piece k takes the next
// free slot. The last island holds the newest piece, so it is the one being built, even when it is full. With no
// piece there is one empty first island. `growLessonId` only marks a piece on the last island.
export function islandsFor(lessonIds: string[], growLessonId?: string): Island[] {
  const islands: Island[] = [{ number: 1, scene: SCENE_ORDER[0]!, filled: 0, grownSlot: null }]
  for (const id of lessonIds) {
    let last = islands.at(-1)!
    if (last.filled === SLOTS[last.scene]) {
      last.grownSlot = null
      last = {
        number: last.number + 1,
        scene: SCENE_ORDER[last.number % SCENE_ORDER.length]!,
        filled: 0,
        grownSlot: null,
      }
      islands.push(last)
    }
    last.filled += 1
    if (id === growLessonId) last.grownSlot = last.filled
  }
  return islands
}
