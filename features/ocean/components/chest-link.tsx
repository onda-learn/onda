'use client'

import Link from 'next/link'
import { readyCheer } from '@/features/learning/correct-sound'

// Every way to an unopened chest. The chest opens as its page loads, and a phone allows its cheer only if this tap readies
// the sound. A full page load would drop that sound, so this is a client navigation.
export function ChestLink(props: Omit<React.ComponentProps<typeof Link>, 'prefetch' | 'onClick'>) {
  return <Link {...props} prefetch={false} onClick={readyCheer} />
}
