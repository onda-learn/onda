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

type Spot = (typeof SCENE_SPOTS)[SceneName][number]
const between = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

// The picture is 640 x 400 scene units. `MARGIN` keeps a creature off the side edges (a squash adds a few units);
// `LIFT` is the room a bob, tilt or squash needs above and below a swimmer.
export const MARGIN = 8
export const LIFT = 18
// The chips sit over the top left of the picture, at a fixed pixel size (about 165 x 40 px). This is that box in scene
// units at the narrowest picture (about 286 px wide), so it also holds on every wider one.
export const CHIPS = { right: 372, bottom: 92 }
// A creature may hide at most this share of a smaller one.
export const HIDDEN_MAX = 1 / 3

// Where a visitor stays: `x` is its centre, `bottom` its feet, `swim` how far it goes each way. A swimmer's whole travel
// stays inside the picture, and if it can reach the chip box it stays below it.
export type Placed = { x: number; bottom: number; swim: number; w: number; h: number }
export function place(spot: Spot, piece: Creature): Placed {
  const { w, h, swim: full } = CREATURES[piece]
  // Keep at least half the swim: a spot near the edge moves in rather than losing its swim.
  const x = between(spot.x, w / 2 + MARGIN + full / 2, 640 - w / 2 - MARGIN - full / 2)
  const swim = Math.min(full, x - w / 2 - MARGIN, 640 - w / 2 - MARGIN - x)
  if (spot.cls === 'floor') return { x, bottom: spot.y, swim, w, h }
  const top = x - swim - w / 2 < CHIPS.right ? CHIPS.bottom + LIFT : LIFT
  return { x, bottom: between(spot.y, top + h / 2, 400 - LIFT - h / 2) + h / 2, swim, w, h }
}

type Box = [number, number, number, number]
const rest = (p: Placed): Box => [p.x - p.w / 2, p.bottom - p.h, p.x + p.w / 2, p.bottom]
const reach = (p: Placed): Box => [p.x - p.swim - p.w / 2, p.bottom - p.h, p.x + p.swim + p.w / 2, p.bottom]
const area = (b: Box) => (b[2] - b[0]) * (b[3] - b[1])
// The share of the smaller box that the other covers.
export function hiddenShare(a: Box, b: Box): number {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0])
  const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1])
  return w > 0 && h > 0 ? (w * h) / Math.min(area(a), area(b)) : 0
}
// How much two visitors break the rule: at rest, neither hides more than HIDDEN_MAX of the other; and a swimmer never
// swims over a creature that stands still. Swimmers may cross each other on the way.
export function clash(a: Placed, b: Placed): number {
  let share = hiddenShare(rest(a), rest(b))
  if ((a.swim === 0) !== (b.swim === 0))
    share = Math.max(share, hiddenShare(a.swim === 0 ? rest(a) : reach(a), b.swim === 0 ? rest(b) : reach(b)))
  return Math.max(0, share - HIDDEN_MAX)
}

// Who visits each creature spot of a scene, in spot order: a species of the spot's class from the whole pack, and the way it faces.
// The draw covers every spot, shown or not, so a spot keeps its visitor while the island fills. `seed` is member, day and island.
// A species sits twice in a scene only when the class has no other left. A species that would break the overlap rule against
// an earlier spot is skipped; if a draw still breaks it, the draw runs again (up to 40 times) and the cleanest one wins.
export function visitorsFor(scene: SceneName, seed: string): Visitor[] {
  const next = random(seed)
  const spots = SCENE_SPOTS[scene]
  let best: Visitor[] = []
  let bestClash = Infinity
  for (let attempt = 0; attempt < 40 && bestClash > 0; attempt++) {
    const used = new Set<string>()
    const placed: Placed[] = []
    let total = 0
    const visitors = spots.map((spot) => {
      const pool = (Object.keys(CREATURES) as Creature[]).filter((c) => CREATURES[c].cls === spot.cls)
      const fresh = pool.filter((c) => !used.has(c))
      const options = (fresh.length > 0 ? fresh : pool).map((piece) => {
        const at = place(spot, piece)
        return { piece, at, clash: Math.max(0, ...placed.map((p) => clash(p, at))) }
      })
      const ok = options.filter((o) => o.clash === 0)
      const pick =
        ok.length > 0 ? ok[Math.floor(next() * ok.length)]! : options.reduce((a, b) => (b.clash < a.clash ? b : a))
      used.add(pick.piece)
      placed.push(pick.at)
      total += pick.clash
      return { piece: pick.piece, dir: next() < 0.5 ? (-1 as const) : (1 as const) }
    })
    if (total < bestClash) [best, bestClash] = [visitors, total]
  }
  return best
}
