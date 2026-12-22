'use client'

import { useCallback, useEffect, useReducer } from 'react'
import { startAgentRunAction, stopAgentRunAction } from '@/features/companion/actions/agent-run-mutation-actions'
import { initialThread, threadReducer, type LoadedConversation, type MessageContext } from '@/features/companion/conversation'
import { entrySkill } from '@/features/companion/quick-choices'
import { newAttemptId } from '@/features/learning/new-attempt-id'
import { useLearningFailure } from '@/features/learning/use-learning-failure'
import { fail, type Result } from '@/server/result'

async function attempt<T>(call: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await call()
  } catch {
    return fail('unavailable')
  }
}

// One learner's conversation with Mây about one lesson: the stored messages, the open run and the actions on them.
// A reload starts from the stored messages. A run still open is followed to its end.
// `lessonId` is null for the conversation on the home page, which belongs to no lesson.
export function useMayConversation(lessonId: string | null, loaded: LoadedConversation) {
  const leave = useLearningFailure()
  const [state, dispatch] = useReducer(threadReducer, loaded, initialThread)
  const { runId, status } = state

  useEffect(() => {
    if (!runId) return
    const stop = new AbortController()
    void (async () => {
      // The Supabase client is about 90 KB. It loads when a run starts, not with every lesson screen.
      const [{ browserClient }, { followRun }] = await Promise.all([import('@/features/companion/browser-client'), import('@/features/companion/run-stream')])
      for await (const part of followRun(browserClient(), runId, stop.signal)) {
        dispatch(part.ended ? { type: 'ended', status: part.ended.status, text: part.text, declined: part.declined, declinedLanguage: part.declinedLanguage } : { type: 'text', text: part.text })
      }
    })().catch(() => {
      if (!stop.signal.aborted) dispatch({ type: 'refused' })
    })
    return () => stop.abort()
  }, [runId])

  // One run at a time: the screen disables its controls while a run is open, and a late tap does nothing.
  const send = useCallback(
    async (text: string, context: MessageContext) => {
      if (status === 'replying') return
      const message = { id: newAttemptId(), role: 'user' as const, text, context }
      dispatch({ type: 'send', message })
      const started = await attempt(() => startAgentRunAction({ messageId: message.id, agentKey: 'may', lessonId, text, context, entrySkill: entrySkill(context.choice) }))
      if (started.success) dispatch({ type: 'started', runId: started.data.runId })
      else if (!leave(started.error)) dispatch({ type: 'refused' })
    },
    [status, lessonId, leave],
  )

  const stop = useCallback(() => {
    if (runId) void attempt(() => stopAgentRunAction(runId))
  }, [runId])

  // The last message goes again as a new one. The failed run keeps its own record.
  const retry = useCallback(() => {
    const last = state.messages.findLast((m) => m.role === 'user')
    if (last?.context) void send(last.text, last.context)
  }, [state.messages, send])

  return { messages: state.messages, status, partial: state.partial, send, stop, retry }
}
