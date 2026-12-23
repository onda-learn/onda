'use client'

import { createContext, useContext } from 'react'
import type { LoadedConversation } from '@/features/companion/conversation'
import type { DeclinedTexts } from '@/features/companion/services/declined-texts'
import { useMayConversation } from '@/features/companion/use-may-conversation'

type Thread = ReturnType<typeof useMayConversation>
type May = {
  lessonTitle: string
  questionLabels: Record<string, string>
  transcribed: string[]
  declined: DeclinedTexts
  timeZone: string
  thread: Thread
}

const MayContext = createContext<May | null>(null)

// Holds the conversation for the whole lesson screen, so it outlives a part of the screen that remounts.
// A lesson page wraps itself in this only when the installation has a model configured.
export function MayProvider({
  lessonId,
  lessonTitle,
  conversation,
  questionLabels = {},
  transcribed = [],
  declined,
  timeZone,
  children,
}: {
  lessonId: string
  lessonTitle: string
  conversation: LoadedConversation
  // Where each question sits in its quiz, such as "2/3", for the divider of an earlier question.
  questionLabels?: Record<string, string>
  // The Videos with a transcript.
  transcribed?: string[]
  // The fixed replies in each language, for a reply that shows in the language the learner wrote in.
  declined: DeclinedTexts
  // The organization's, for the day lines.
  timeZone: string
  children: React.ReactNode
}) {
  const thread = useMayConversation(lessonId, conversation)
  return (
    // react-doctor-disable-next-line react-doctor/jsx-no-constructed-context-values -- the provider renders only when the thread or a prop changed, so the value is new each time
    <MayContext value={{ lessonTitle, questionLabels, transcribed, declined, timeZone, thread }}>{children}</MayContext>
  )
}

// Null where the screen has no Mây: no model configured, so the step shows nothing about her.
export const useMay = () => useContext(MayContext)
