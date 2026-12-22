'use client'

import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import type { MayStep, Place } from '@/features/companion/chat-state'
import { MayChat } from '@/features/companion/components/may-chat'
import { useMay } from '@/features/companion/components/may-provider'
import { cardState, formatPosition, threadItems, type Here, type MessageContext } from '@/features/companion/conversation'
import { CHOICE_KEY, choiceMessage, quickChoices, type Choice } from '@/features/companion/quick-choices'
import { holdVideo, type Media } from '@/features/companion/video-hold'

// Mây on a real lesson step: the studio's chat over the stored conversation. The step passes what only it knows:
// the question, whether the answer is checked, and the video element.
export function LessonMay({ step, question, checked, media }: { step: MayStep; question?: { id: string }; checked?: boolean; media?: React.RefObject<Media | null> }) {
  const may = useMay()
  const t = useTranslations('companion')
  const [seconds, setSeconds] = useState<number | undefined>()
  const hold = useRef<ReturnType<typeof holdVideo> | null>(null)
  if (!may) return null
  const { thread, lessonTitle, questionLabels } = may

  const here: Here = { step, position: seconds, questionId: question?.id }
  const where = (h: Here): Place => ({
    step: h.step,
    position: h.step === 'video' ? (h.position === undefined ? undefined : formatPosition(h.position)) : h.step === 'quiz' ? questionLabels[h.questionId ?? ''] : undefined,
  })
  const label = (choice: string, n?: number) => (choice === 'hint' ? t('choiceHint', { n: n ?? 1 }) : choice in CHOICE_KEY ? t(CHOICE_KEY[choice as keyof typeof CHOICE_KEY]) : undefined)

  const items = threadItems(thread.messages, here, { lesson: lessonTitle, where, label })
  if (thread.partial) items.push({ id: 'streaming', kind: 'may', text: thread.partial })

  // The playback position is read when the learner writes, not kept: it moves while the video plays.
  const context = (choice?: string): MessageContext => {
    const position = media?.current ? Math.floor(media.current.currentTime) : undefined
    return { step, ...(position === undefined ? {} : { position }), ...(question ? { question_id: question.id } : {}), ...(choice ? { choice } : {}) }
  }
  const choose = (c: Choice) => {
    const m = choiceMessage(c)
    if (m) void thread.send(m.text, context(m.choice))
  }

  return (
    <MayChat
      lesson={lessonTitle}
      place={where(here)}
      items={items}
      choices={quickChoices(cardState(step, thread.messages, { questionId: question?.id, checked }))}
      status={thread.status}
      onChoose={choose}
      onSend={(text) => void thread.send(text, context())}
      onStop={thread.stop}
      onRetry={thread.retry}
      onExpand={() => setSeconds(media?.current?.currentTime)}
      onOpen={() => {
        hold.current = holdVideo(media?.current)
        setSeconds(hold.current.seconds)
      }}
      onClose={() => {
        hold.current?.release()
        hold.current = null
      }}
    />
  )
}
