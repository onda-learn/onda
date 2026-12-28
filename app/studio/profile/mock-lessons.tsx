'use client'

import { MyLessons } from '@/features/lessons/components/my-lessons'
import { ok } from '@/server/result'

// The studio runs no action: each one succeeds, and a share names the lesson's new state. The `failed` state shows the notice a failed action leaves.
export function MockMyLessons(props: Omit<React.ComponentProps<typeof MyLessons>, 'actions'>) {
  return (
    <MyLessons
      {...props}
      linkOf={() => new URL('/studio/video', window.location.origin).href}
      actions={{
        remove: async () => ok(null),
        share: async (id) =>
          ok({
            outcome: props.initial.some((l) => l.id === id && l.updates) ? ('updated' as const) : ('shared' as const),
          }),
        copy: async () => ok({ id: crypto.randomUUID() }),
        removeShared: async () => ok(null),
        update: async () => ok({ id: crypto.randomUUID() }),
      }}
    />
  )
}
