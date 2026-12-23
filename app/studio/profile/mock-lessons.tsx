'use client'

import { MyLessons } from '@/features/lessons/components/my-lessons'
import { ok } from '@/server/result'

// The studio runs no action: a delete always succeeds. The `failed` state shows the notice a failed delete leaves.
export function MockMyLessons(props: Omit<React.ComponentProps<typeof MyLessons>, 'remove'>) {
  return <MyLessons {...props} remove={async () => ok(null)} />
}
