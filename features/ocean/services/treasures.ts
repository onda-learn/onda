// Database item numbers start at one. Keep this order across translations and releases.
export const treasureIds = [
  'pearl',
  'necklace',
  'pendant',
  'orb',
  'emerald',
  'ruby',
  'sapphire',
  'amethyst',
  'earrings',
  'tiara',
  'diamond',
  'butterfly',
  'trident',
  'conch',
  'mirror',
  'harp',
  'spellbook',
  'vase',
  'chalice',
  'globe',
  'star',
  'moon',
  'sun',
  'heart',
  'coin',
  'doubloons',
  'key',
  'compass',
  'map',
  'telescope',
  'bottle',
  'wheel',
  'anchor',
  'sextant',
  'hourglass',
  'chest',
] as const
export type TreasureId = (typeof treasureIds)[number]
export const treasureImage = (id: TreasureId) => `/rewards/treasures/${id}.png`
// 128 px copies. The grid and the reef draw many at once, and a full image weighs about 150 KB.
export const treasureThumb = (id: TreasureId) => `/rewards/treasures/small/${id}.webp`
export type Discovery = {
  id: string
  course_id: string | null
  title: string | null
  item: TreasureId | null
  created_at: string
  opened_at: string | null
}

const REEF_SPOTS = 20
// In the order the learner opened them. A new find takes the next free spot and, once the floor is full, replaces the
// oldest without moving the others.
export function reefFloorOf(opened: TreasureId[]): TreasureId[] {
  const floor: TreasureId[] = []
  opened.forEach((item, n) => (floor[n % REEF_SPOTS] = item))
  return floor
}

export const reefFloor = (found: Discovery[]) =>
  reefFloorOf(
    found
      .flatMap(({ item, opened_at }) => (item && opened_at ? [{ item, opened_at }] : []))
      .sort((a, b) => (a.opened_at < b.opened_at ? -1 : 1))
      .map(({ item }) => item),
  )
