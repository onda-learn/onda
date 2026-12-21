export type SceneName = 'lagoon' | 'arch' | 'peaks'

// The scenes in the order a learner fills them, and the coral slots each one holds. A unit test checks the
// counts against the artwork.
export const SCENE_ORDER: SceneName[] = ['lagoon', 'arch', 'peaks']
export const SLOTS: Record<SceneName, number> = { lagoon: 12, arch: 13, peaks: 13 }

// `number` counts from 1. `filled` slots are shown, in slot order. `grownSlot` is the slot of the coral just earned.
export type Island = { number: number; scene: SceneName; filled: number; grownSlot: number | null }

// Corals, oldest first, fill islands in order: lagoon, arch, peaks, then the cycle repeats. Coral k takes the next
// free slot. The last island holds the newest coral, so it is the one being built, even when it is full. With no
// coral there is one empty lagoon. `growLessonId` only marks a coral on the last island.
export function islandsFor(lessonIds: string[], growLessonId?: string): Island[] {
  const islands: Island[] = [{ number: 1, scene: SCENE_ORDER[0]!, filled: 0, grownSlot: null }]
  for (const id of lessonIds) {
    let last = islands.at(-1)!
    if (last.filled === SLOTS[last.scene]) {
      last.grownSlot = null
      last = { number: last.number + 1, scene: SCENE_ORDER[last.number % SCENE_ORDER.length]!, filled: 0, grownSlot: null }
      islands.push(last)
    }
    last.filled += 1
    if (id === growLessonId) last.grownSlot = last.filled
  }
  return islands
}
