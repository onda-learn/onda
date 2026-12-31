import { SCENE_ORDER, SLOTS } from '@/features/ocean/services/islands'
import { treasureIds, type TreasureId } from '@/features/ocean/services/treasures'

type Visit = { name: string; avatar: string | null; pieces: number; treasures: TreasureId[] }

const firstIsland = SLOTS[SCENE_ORDER[0]!]

export const visits: Record<'treasures' | 'new-member' | 'large' | 'long-name', Visit> = {
  treasures: { name: 'Phương', avatar: 'octopus', pieces: 9, treasures: treasureIds.slice(0, 7) },
  'new-member': { name: 'Huy', avatar: null, pieces: 0, treasures: [] },
  large: { name: 'Minh', avatar: 'seal', pieces: firstIsland * 3 + 5, treasures: treasureIds.slice(0, 20) },
  'long-name': {
    name: 'Nguyễn Hoàng Phương Thảo Nguyên Khánh Linh',
    avatar: 'otter',
    pieces: 4,
    treasures: treasureIds.slice(12, 15),
  },
}
