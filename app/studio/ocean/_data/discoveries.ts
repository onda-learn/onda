import { treasureIds, type TreasureId } from '@/features/ocean/services/treasures'

const found = treasureIds.map((item, i) => ({
  id: item as string,
  item: item as TreasureId | null,
  title: i % 2 ? 'Everyday conversations' : null,
  created_at: '2026-12-25T12:00:00Z',
  href: '/studio/course-treasure?state=saved&item=' + item,
}))

// The unopened chest is the oldest row, so the grid must move it to the front.
export const discoveries = [
  ...found,
  {
    id: 'unopened',
    item: null,
    title: 'Everyday conversations',
    created_at: '2026-12-01T12:00:00Z',
    href: '/studio/course-treasure',
  },
]

// A full reef floor: twenty treasures, taken across the three sets.
export const reefTreasures: TreasureId[] = treasureIds.filter((_, i) => i % 9 < 5)
