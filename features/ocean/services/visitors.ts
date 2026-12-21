import { CREATURES, SCENE_SPOTS } from '@/features/ocean/scenes/scene-svg.generated'
import type { SceneName } from '@/features/ocean/services/islands'

export type Creature = keyof typeof CREATURES
export type Visitor = { piece: Creature; dir: 1 | -1 }

// FNV-1a, then mulberry32: a tiny seeded generator, the same on the server and in a test.
function random(seed: string): () => number {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Who visits each creature spot of a scene, in spot order: a species of the spot's class from the whole pack, and the way it faces.
// The draw covers every spot, shown or not, so a spot keeps its visitor while the island fills. `seed` is member, day and island.
// A species sits twice in a scene only when the class has no other left.
export function visitorsFor(scene: SceneName, seed: string): Visitor[] {
  const next = random(seed)
  const used = new Set<string>()
  return SCENE_SPOTS[scene].map((spot) => {
    const pool = (Object.keys(CREATURES) as Creature[]).filter((c) => CREATURES[c].cls === spot.cls)
    const fresh = pool.filter((c) => !used.has(c))
    const options = fresh.length > 0 ? fresh : pool
    const piece = options[Math.floor(next() * options.length)]!
    used.add(piece)
    return { piece, dir: next() < 0.5 ? -1 : 1 }
  })
}
