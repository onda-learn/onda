'use client'

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { loadOlderMessagesAction } from '@/features/companion/actions/agent-run-fetch-actions'
import {
  openMayAction,
  startAgentRunAction,
  stopAgentRunAction,
} from '@/features/companion/actions/agent-run-mutation-actions'
import {
  initialThread,
  threadReducer,
  type LoadedConversation,
  type MessageContext,
} from '@/features/companion/conversation'
import { entrySkill } from '@/features/companion/quick-choices'
import { useSupabaseSettings } from '@/features/shared/supabase-settings'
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
// `agentKey`: the agent that answers. A draft's conversation is with `author`, whom the member meets as Mây.
export function useMayConversation(lessonId: string | null, loaded: LoadedConversation, agentKey = 'may') {
  const leave = useLearningFailure()
  const supabase = useSupabaseSettings()
  const [state, dispatch] = useReducer(threadReducer, loaded, initialThread)
  const { runId, status } = state

  // react-doctor-disable-next-line react-doctor/no-set-state-after-await-in-effect -- the cleanup aborts the signal, and the loop checks it before each dispatch
  useEffect(() => {
    if (!runId) return
    const stop = new AbortController()
    void (async () => {
      // The Supabase client is about 90 KB. It loads when a run starts, not with every lesson screen.
      const [{ browserClient }, { followRun }] = await Promise.all([
        import('@/features/companion/browser-client'),
        import('@/features/companion/run-stream'),
      ])
      for await (const part of followRun(browserClient(supabase), runId, stop.signal)) {
        if (stop.signal.aborted) return
        dispatch(
          part.ended
            ? {
                type: 'ended',
                status: part.ended.status,
                text: part.text,
                declined: part.declined,
                declinedLanguage: part.declinedLanguage,
              }
            : { type: 'text', text: part.text },
        )
      }
    })().catch(() => {
      if (!stop.signal.aborted) dispatch({ type: 'refused' })
    })
    return () => stop.abort()
  }, [runId, supabase])

  // A tap on stop can come before the server names the run, or before the screen shows the name.
  const stopEarly = useRef(false)
  const startedRun = useRef<string | null>(null)

  // One run at a time: the screen disables its controls while a run is open, and a late tap does nothing.
  const send = useCallback(
    async (text: string, context: MessageContext) => {
      if (status === 'replying') return
      const message = { id: newAttemptId(), role: 'user' as const, text, context, at: new Date().toISOString() }
      stopEarly.current = false
      startedRun.current = null
      dispatch({ type: 'send', message })
      const started = await attempt(() =>
        startAgentRunAction({
          messageId: message.id,
          agentKey,
          lessonId,
          text,
          context,
          entrySkill: entrySkill(context.choice),
        }),
      )
      if (started.success) {
        startedRun.current = started.data.runId
        dispatch({ type: 'started', runId: started.data.runId })
        if (stopEarly.current) void attempt(() => stopAgentRunAction(started.data.runId))
      } else if (!leave(started.error)) dispatch({ type: 'refused' })
    },
    [status, lessonId, agentKey, leave],
  )

  const stop = useCallback(() => {
    const id = runId ?? startedRun.current
    if (id) void attempt(() => stopAgentRunAction(id))
    else stopEarly.current = true
  }, [runId])

  // The last message goes again as a new one. The failed run keeps its own record.
  const retry = useCallback(() => {
    const last = state.messages.findLast((m) => m.role === 'user')
    if (last?.context) void send(last.text, last.context)
  }, [state.messages, send])

  // The learner opened the conversation outside lessons: the database decides whether Mây speaks first. A run that starts is
  // followed like any reply. Nothing waits on it: the learner can already write, and send once it ends.
  const open = useCallback(async () => {
    if (lessonId !== null || status === 'replying') return
    const opened = await attempt(() => openMayAction())
    if (opened.success) {
      if (opened.data) dispatch({ type: 'opened', runId: opened.data.runId })
    } else leave(opened.error)
  }, [lessonId, status, leave])

  // Older messages of the conversation outside lessons, from the oldest one held.
  const [loadingOlder, setLoadingOlder] = useState(false)
  const oldest = state.messages.find((m) => m.seq !== undefined)?.seq
  const loadOlder = useCallback(async () => {
    if (lessonId !== null || loadingOlder || !state.hasMore || oldest === undefined) return
    setLoadingOlder(true)
    try {
      const older = await attempt(() => loadOlderMessagesAction(oldest))
      if (older.success) dispatch({ type: 'older', messages: older.data.messages, hasMore: older.data.hasMore })
      else leave(older.error)
    } finally {
      setLoadingOlder(false)
    }
  }, [lessonId, loadingOlder, state.hasMore, oldest, leave])

  // The first meeting's greeting is a run that the home page started: follow it like any reply.
  const follow = useCallback((started: string) => dispatch({ type: 'opened', runId: started }), [])

  return {
    messages: state.messages,
    status,
    partial: state.partial,
    hasMore: state.hasMore,
    loadingOlder,
    send,
    stop,
    retry,
    open,
    loadOlder,
    follow,
  }
}
