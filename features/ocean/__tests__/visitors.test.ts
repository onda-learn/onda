import { describe, expect, it } from 'vitest'
import { sceneMarkup } from '@/features/ocean/scenes/scene-markup'
import { CREATURES, SCENE_SPOTS } from '@/features/ocean/scenes/scene-svg.generated'
import { SCENE_ORDER, SLOTS } from '@/features/ocean/services/islands'
import { CHIPS, HIDDEN_MAX, LIFT, hiddenShare, visitorsFor } from '@/features/ocean/services/visitors'

const DAYS = Array.from({ length: 12 }, (_, i) => 100 + i)
const seed = (member: string, day: number, island = 1) => `${member}|${day}|${island}`

// The children of the reef layer, one string each: the pieces in paint order.
function reefPieces(svg: string): string[] {
  const start = svg.indexOf('<g data-layer="reef">') + '<g data-layer="reef">'.length
  const pieces: string[] = []
  let depth = 0
  let from = start
  for (const m of svg.slice(start).matchAll(/<g[\s>]|<\/g>/g)) {
    depth += m[0] === '</g>' ? -1 : 1
    if (depth < 0) break
    if (depth === 0) {
      pieces.push(svg.slice(from, start + m.index + 4).trim())
      from = start + m.index + 4
    }
  }
  return pieces
}
const isCreature = (piece: string) =>
  /data-kind="(fish|friend)"|^<g data-slot="\d+"( display="none")?><\/g>$/.test(piece)

describe('visitorsFor', () => {
  it.each(SCENE_ORDER)('gives the same member the same visitors all day (%s)', (scene) => {
    expect(visitorsFor(scene, seed('lan', 100))).toEqual(visitorsFor(scene, seed('lan', 100)))
  })

  it.each(SCENE_ORDER)('changes at least one visitor from one day to the next (%s)', (scene) => {
    for (const day of DAYS)
      expect(visitorsFor(scene, seed('lan', day))).not.toEqual(visitorsFor(scene, seed('lan', day + 1)))
  })

  it.each(SCENE_ORDER)('gives another member other visitors (%s)', (scene) => {
    for (const day of DAYS)
      expect(visitorsFor(scene, seed('lan', day))).not.toEqual(visitorsFor(scene, seed('minh', day)))
  })

  it('draws another island of the same day differently', () => {
    expect(visitorsFor('turtle-bay', seed('lan', 100, 1))).not.toEqual(visitorsFor('turtle-bay', seed('lan', 100, 5)))
  })

  it.each(SCENE_ORDER)('puts a creature of the right class at every spot, over many days (%s)', (scene) => {
    for (const day of DAYS) {
      const visitors = visitorsFor(scene, seed('lan', day))
      expect(visitors).toHaveLength(SCENE_SPOTS[scene].length)
      visitors.forEach((v, i) => {
        const spot = SCENE_SPOTS[scene][i]!
        expect(CREATURES[v.piece].cls).toBe(spot.cls)
        if (spot.cls === 'floor') expect(['crab', 'octopus']).toContain(v.piece)
        if (spot.cls === 'large') expect(['turtle', 'ray']).toContain(v.piece)
        if (spot.cls === 'small') expect(v.piece).toMatch(/^(fish-\d|jelly|seahorse)$/)
      })
    }
  })

  it.each(SCENE_ORDER)('names no species twice in a scene while the class has another (%s)', (scene) => {
    for (const day of DAYS) {
      const visitors = visitorsFor(scene, seed('lan', day))
      for (const cls of ['floor', 'large', 'small'] as const) {
        const pool = Object.values(CREATURES).filter((c) => c.cls === cls).length
        const pieces = visitors.filter((_, i) => SCENE_SPOTS[scene][i]!.cls === cls).map((v) => v.piece)
        if (pieces.length <= pool) expect(new Set(pieces).size).toBe(pieces.length)
      }
    }
  })

  it('draws from the whole pack: over many days every species visits, and both facings occur', () => {
    const seen = new Set<string>()
    const dirs = new Set<number>()
    for (let day = 0; day < 60; day++)
      for (const scene of SCENE_ORDER)
        for (const v of visitorsFor(scene, seed('lan', day))) {
          seen.add(v.piece)
          dirs.add(v.dir)
        }
    expect([...seen].toSorted()).toEqual(Object.keys(CREATURES).toSorted())
    expect([...dirs].toSorted()).toEqual([-1, 1])
  })
})

describe('visitors in the scene', () => {
  const growth = (scene: (typeof SCENE_ORDER)[number]) => [
    0,
    1,
    6,
    Math.floor(SLOTS[scene] / 2),
    SLOTS[scene] - 1,
    SLOTS[scene],
  ]

  it.each(SCENE_ORDER)('shows two creatures at the start and one more per earned creature slot (%s)', (scene) => {
    for (const filled of growth(scene)) {
      const svg = sceneMarkup(scene, { filled, uid: 'x', seed: seed('lan', 100) })
      const shown = reefPieces(svg).filter(
        (p) => /^<g (data-slot="\d+" )?data-kind="(fish|friend)"/.test(p) && !/display="none"/.test(p.slice(0, 40)),
      )
      const expected = SCENE_SPOTS[scene].filter((s) => s.slot === null || s.slot <= filled).length
      expect(shown).toHaveLength(expected)
      expect(SCENE_SPOTS[scene].filter((s) => s.slot === null)).toHaveLength(2)
    }
  })

  it.each(SCENE_ORDER)('changes only the creatures from day to day: every still piece is identical (%s)', (scene) => {
    const filled = SLOTS[scene]
    const a = reefPieces(sceneMarkup(scene, { filled, uid: 'x', seed: seed('lan', 100) }))
    const b = reefPieces(sceneMarkup(scene, { filled, uid: 'x', seed: seed('lan', 101) }))
    expect(a).toHaveLength(b.length)
    expect(a.filter((p) => !isCreature(p))).toEqual(b.filter((p) => !isCreature(p)))
    expect(a.filter(isCreature)).not.toEqual(b.filter(isCreature))
    // The paint order of stills and creatures is the same on both days.
    expect(a.map(isCreature)).toEqual(b.map(isCreature))
  })

  it.each(SCENE_ORDER)("keeps a spot's visitor as the island fills during one day (%s)", (scene) => {
    const piecesAt = (filled: number) =>
      reefPieces(sceneMarkup(scene, { filled, uid: 'x', seed: seed('lan', 100) })).filter((p) =>
        /data-kind="(fish|friend)"/.test(p),
      )
    const few = piecesAt(3)
    const all = piecesAt(SLOTS[scene])
    for (const p of few) expect(all).toContain(p)
  })

  it('draws every visitor at its own size, not stretched, and inside the picture', () => {
    for (const scene of SCENE_ORDER)
      for (let day = 0; day < 30; day++) {
        const svg = sceneMarkup(scene, { filled: SLOTS[scene], uid: 'x', seed: seed('lan', day) })
        const drawn = [
          ...reefPieces(svg)
            .filter(isCreature)
            .join('')
            .matchAll(
              /<g transform="translate\(([\d.]+) ([\d.]+)\) scale\((-?1) 1\)"><svg x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)" viewBox="0 0 (\d+) (\d+)"/g,
            ),
        ]
        expect(drawn).toHaveLength(SCENE_SPOTS[scene].length)
        for (const m of drawn) {
          const [x, bottom, , left, top, w, h, vw, vh] = m.slice(1).map(Number) as [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]
          expect(w / h).toBeCloseTo(vw / vh, 1)
          expect(left).toBe(-w / 2)
          expect(top).toBe(-h)
          expect(x - w / 2).toBeGreaterThanOrEqual(0)
          expect(x + w / 2).toBeLessThanOrEqual(640)
          expect(bottom - h).toBeGreaterThanOrEqual(0)
          expect(bottom).toBeLessThanOrEqual(400)
        }
      }
  })
})

// Each visitor as the markup places it: its resting box, and how far it swims each way.
const BODY =
  /data-move style="transform-origin:[^"]*?(?:--swim:([\d.]+)px)?">(?:<ellipse[^>]*>)?<g transform="translate\(([\d.]+) ([\d.]+)\) scale\(-?1 1\)"><svg x="-?[\d.]+" y="-?[\d.]+" width="([\d.]+)" height="([\d.]+)"/g
type Body = { swim: number; box: [number, number, number, number]; reach: [number, number, number, number] }
function bodies(scene: (typeof SCENE_ORDER)[number], day: number): Body[] {
  const svg = sceneMarkup(scene, { filled: SLOTS[scene], uid: 'x', seed: seed('lan', day) })
  return [...reefPieces(svg).filter(isCreature).join('').matchAll(BODY)].map((m) => {
    const [swim, x, bottom, w, h] = [Number(m[1] ?? 0), ...m.slice(2).map(Number)] as [
      number,
      number,
      number,
      number,
      number,
    ]
    return {
      swim,
      box: [x - w / 2, bottom - h, x + w / 2, bottom],
      reach: [x - swim - w / 2, bottom - h, x + swim + w / 2, bottom],
    }
  })
}

describe('where visitors swim', () => {
  const days = Array.from({ length: 40 }, (_, i) => i)

  it.each(SCENE_ORDER)(
    'keeps every creature, over its whole swim, inside the picture and clear of the chips (%s)',
    (scene) => {
      for (const day of days) {
        const found = bodies(scene, day)
        expect(found).toHaveLength(SCENE_SPOTS[scene].length)
        for (const { swim, box, reach } of found) {
          expect(reach[0]).toBeGreaterThanOrEqual(0)
          expect(reach[2]).toBeLessThanOrEqual(640)
          expect(box[1]).toBeGreaterThanOrEqual(0)
          expect(box[3]).toBeLessThanOrEqual(400)
          // A swimmer keeps room for its bob; it stays below the chips wherever its swim could reach them.
          if (swim > 0) {
            expect(box[1]).toBeGreaterThanOrEqual(LIFT)
            expect(box[3]).toBeLessThanOrEqual(400 - LIFT)
            if (reach[0] < CHIPS.right) expect(box[1]).toBeGreaterThanOrEqual(CHIPS.bottom)
          }
        }
      }
    },
  )

  it.each(SCENE_ORDER)(
    'hides no creature by more than a third at rest, and no swimmer over one that stands still (%s)',
    (scene) => {
      for (const day of days) {
        const found = bodies(scene, day)
        found.forEach((a, i) =>
          found.slice(i + 1).forEach((b) => {
            expect(hiddenShare(a.box, b.box)).toBeLessThanOrEqual(HIDDEN_MAX)
            if ((a.swim === 0) !== (b.swim === 0)) {
              const [still, swimmer] = a.swim === 0 ? [a, b] : [b, a]
              expect(hiddenShare(still.box, swimmer.reach)).toBeLessThanOrEqual(HIDDEN_MAX)
            }
          }),
        )
      }
    },
  )
})
