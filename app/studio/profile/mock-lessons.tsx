'use client'

import { MyLessons } from '@/features/lessons/components/my-lessons'
import { ok } from '@/server/result'

// The studio runs no action: each one succeeds, and a share names the lesson's new state. The `failed` state shows the notice a failed action leaves.
export function MockMyLessons(props: Omit<React.ComponentProps<typeof MyLessons>, 'actions'>) {
  return (
    <MyLessons
      {...props}
      actions={{
        remove: async () => ok(null),
        share: async () => ok({ outcome: 'shared' as const }),
        copy: async () => ok({ id: crypto.randomUUID() }),
        removeShared: async () => ok(null),
      }}
    />
  )
}
