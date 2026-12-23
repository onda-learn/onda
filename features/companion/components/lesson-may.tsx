'use client'

import { useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { LessonPlace, MayStep } from '@/features/companion/chat-state'
import { MayChat } from '@/features/companion/components/may-chat'
import { useMay } from '@/features/companion/components/may-provider'
import {
  cardState,
  DECLINED_KEY,
  formatPosition,
  messageContext,
  threadItems,
  type Here,
  type MessageContext,
} from '@/features/companion/conversation'
import { CHOICE_KEY, choiceMessage, quickChoices, type Choice } from '@/features/companion/quick-choices'
import { useDayLine } from '@/features/companion/use-day-line'
import { holdVideo, type Media } from '@/features/companion/video-hold'
import type { Locale } from '@/server/i18n/resolve-locale'

// Mây on a real lesson step: the studio's chat over the stored conversation. The step passes what only it knows:
// the question, whether the answer is checked, and the video element.
// On Slides, `slide` is the slide in view: its number and how many there are.
export function LessonMay({
  step,
  question,
  checked,
  activityId,
  media,
  slide,
}: {
  step: MayStep
  question?: { id: string }
  checked?: boolean
  activityId?: string
  media?: React.RefObject<Media | null>
  slide?: { n: number; total: number }
}) {
  const may = useMay()
  const t = useTranslations('companion')
  const language = useLocale() as Locale
  const [seconds, setSeconds] = useState<number | undefined>()
  const hold = useRef<ReturnType<typeof holdVideo> | null>(null)
  const dayLine = useDayLine(may?.timeZone ?? 'UTC')
  if (!may) return null
  const { thread, lessonTitle, questionLabels, transcribed, declined } = may

  const here: Here = { step, position: step === 'slides' ? slide?.n : seconds, questionId: question?.id }
  const where = (h: Here): LessonPlace => ({
    step: h.step,
    position:
      h.step === 'video'
        ? h.position === undefined
          ? undefined
          : formatPosition(h.position)
        : h.step === 'slides'
          ? slide && h.position !== undefined
            ? `${h.position}/${slide.total}`
            : undefined
          : h.step === 'quiz'
            ? questionLabels[h.questionId ?? '']
            : undefined,
  })
  const label = (choice: string, n?: number) =>
    choice === 'hint'
      ? t('choiceHint', { n: n ?? 1 })
      : choice in CHOICE_KEY
        ? t(CHOICE_KEY[choice as keyof typeof CHOICE_KEY])
        : undefined

  const items = threadItems(thread.messages, here, {
    lesson: lessonTitle,
    where,
    label,
    declined: (topic, from) => declined[from as Locale]?.[topic] ?? t(DECLINED_KEY[topic]),
    timeZone: may.timeZone,
    dayLine,
  })
  if (thread.partial) items.push({ id: 'streaming', kind: 'may', text: thread.partial })

  // The playback position is read when the learner writes, not kept: it moves while the video plays.
  const context = (choice?: string): MessageContext => {
    return messageContext(
      {
        step,
        position: step === 'slides' ? slide?.n : media?.current?.currentTime,
        questionId: question?.id,
        activityId,
      },
      language,
      choice,
    )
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
      choices={quickChoices(
        cardState(step, thread.messages, {
          questionId: question?.id,
          checked,
          transcript: !!activityId && transcribed.includes(activityId),
        }),
      )}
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
