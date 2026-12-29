import type { Discovery } from '@/features/ocean/services/treasures'

// What the home page offers for unopened chests: the one chest itself, or the collection when several wait.
export function waitingChest(found: Discovery[]) {
  const [first, ...rest] = found.filter((d) => !d.item)
  if (!first) return undefined
  if (rest.length === 0) return { href: `/ocean/treasures/${first.id}`, title: first.title }
  return { href: '/ocean#treasures', count: rest.length + 1 }
}
