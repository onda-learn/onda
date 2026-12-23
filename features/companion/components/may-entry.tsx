import type { ReturnTarget } from '@/features/companion/chat-state'
import { HomeMay } from '@/features/companion/components/home-may'
import { MayCorner } from '@/features/companion/components/may-control'
import { mayForHome } from '@/features/companion/services/may-for-home'
import { currentMember } from '@/features/access/services/current-member'

// Mây's control on a screen outside lessons. It reads the conversation itself, so a page adds one element. With no model
// configured, or no member, it renders nothing.
export async function MayEntry({ from }: { from: Exclude<ReturnTarget, 'video' | 'quiz' | 'lesson'> }) {
  const member = await currentMember()
  if (!member.success) return null
  const conversation = await mayForHome(member.data.client, member.data.memberId)
  return conversation ? (
    <MayCorner>
      <HomeMay conversation={conversation} from={from} />
    </MayCorner>
  ) : null
}
