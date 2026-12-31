import type { MemberRow } from '@/features/ocean/components/member-list'
import { treasureIds } from '@/features/ocean/services/treasures'

const row = (name: string, avatar: string | null, count: number, from = 0): MemberRow => ({
  id: name,
  name,
  avatar,
  isYou: false,
  treasures: treasureIds.slice(from, from + count),
  href: '/studio/member-ocean',
})

const you: MemberRow = { ...row('Lan', 'turtle', 3, 4), isYou: true, href: '/studio/ocean' }

// Already in list order: most treasures first, then name.
const many = [
  row('Phương', 'octopus', 20),
  row('Minh', 'seal', 5, 20),
  row('Bảo', 'shark', 3, 28),
  you,
  row('Hà', 'penguin', 2, 14),
  row('Tú', 'puffer', 1, 9),
  row('Huy', null, 0),
  row('Mai', 'jelly', 0),
]

export const members: Record<'many' | 'few' | 'long' | 'alone', MemberRow[]> = {
  many,
  few: [many[0]!, you, many[6]!],
  long: [
    row('Nguyễn Hoàng Phương Thảo Nguyên Khánh Linh', 'otter', 16),
    row('Trương Công Đặng Quỳnh Anh Thư Ngọc Diệp', null, 16, 16),
    { ...you, name: 'Huỳnh Thị Mỹ Duyên Tường Vy', treasures: treasureIds.slice(20) },
  ],
  alone: [{ ...you, treasures: [] }],
}
