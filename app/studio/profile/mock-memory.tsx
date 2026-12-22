'use client'

import { MayMemory } from '@/features/companion/components/may-memory'
import { ok } from '@/server/result'

// The studio runs no action: a removal always succeeds.
export function MockMayMemory(props: Omit<React.ComponentProps<typeof MayMemory>, 'remove' | 'removeAll'>) {
  return <MayMemory {...props} remove={async () => ok(null)} removeAll={async () => ok(null)} />
}
