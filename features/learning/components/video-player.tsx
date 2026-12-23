'use client'

import { useEffect } from 'react'
import ReactPlayer from 'react-player'
import { isPlayable } from '@/features/learning/services/video-source'

// The one video component (AD-9). It plays only links the classifier accepts and reports three events:
// the player is ready (so the loading state can end), the video ended, or playback failed.
// Under NEXT_PUBLIC_ONDA_E2E the browser tests drive those events by hand: no frame loads and no network is needed.
const TEST_HOOK = process.env.NEXT_PUBLIC_ONDA_E2E === '1'

export function VideoPlayer({
  url,
  signed = false,
  onReady,
  onEnded,
  onError,
  mediaRef,
}: {
  url: string | null
  // The server made this link (an uploaded video). It needs no classifier check; a link an author typed does.
  signed?: boolean
  onReady: () => void
  onEnded: () => void
  onError: () => void
  // The player's media element, so the lesson can pause and resume the video around Mây's conversation.
  mediaRef?: React.Ref<HTMLVideoElement>
}) {
  const playable = isPlayable(url, signed)

  useEffect(() => {
    if (!playable) onError()
  }, [playable, onError])

  useEffect(() => {
    if (!TEST_HOOK) return
    Reflect.set(window, '__ondaPlayer', { ready: onReady, ended: onEnded, error: onError })
    return () => {
      Reflect.deleteProperty(window, '__ondaPlayer')
    }
  }, [onReady, onEnded, onError])

  if (!playable || TEST_HOOK || url === null) return null
  // react-player's own `onReady` rides on `loadstart`, which a YouTube embed fires before React attaches its listener
  // and again only after play. `loadedmetadata` fires when the embed's API is ready, with the player already on screen.
  return <ReactPlayer ref={mediaRef} src={url} controls width="100%" height="100%" onReady={onReady} onLoadedMetadata={onReady} onEnded={onEnded} onError={onError} />
}
