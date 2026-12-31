'use client'

import { useEffect } from 'react'
import ReactPlayer from 'react-player'
import { isPlayable } from '@/features/learning/services/video-source'

// The one video component (AD-9). It plays only links the classifier accepts and reports four events:
// the player is ready (so the loading state can end), the playback time moved, the video ended, or playback failed.
// Under NEXT_PUBLIC_ONDA_E2E the browser tests drive those events by hand: no frame loads and no network is needed.
const TEST_HOOK = process.env.NEXT_PUBLIC_ONDA_E2E === '1'

export function VideoPlayer({
  url,
  signed = false,
  onReady,
  onEnded,
  onError,
  onTime,
  mediaRef,
}: {
  url: string | null
  // The server made this link (an uploaded video). It needs no classifier check; a link an author typed does.
  signed?: boolean
  onReady: () => void
  onEnded: () => void
  onError: () => void
  // The playback time and the video's length in seconds, while the video plays and after a seek.
  onTime?: (seconds: number, duration?: number) => void
  // The player's media element, so the lesson can pause and resume the video around Mây's conversation.
  mediaRef?: React.Ref<HTMLVideoElement>
}) {
  const playable = isPlayable(url, signed)

  useEffect(() => {
    if (!playable) onError()
  }, [playable, onError])

  useEffect(() => {
    if (!TEST_HOOK) return
    Reflect.set(window, '__ondaPlayer', { ready: onReady, ended: onEnded, error: onError, time: onTime })
    return () => {
      Reflect.deleteProperty(window, '__ondaPlayer')
    }
  }, [onReady, onEnded, onError, onTime])

  if (!playable || TEST_HOOK || url === null) return null
  const reportTime = (event: React.SyntheticEvent<HTMLVideoElement>) =>
    onTime?.(event.currentTarget.currentTime, event.currentTarget.duration)
  // react-player's own `onReady` rides on `loadstart`, which a YouTube embed fires before React attaches its listener
  // and again only after play. `loadedmetadata` fires when the embed's API is ready, with the player already on screen.
  // `seeked` is there for a seek made while paused: Vimeo knows its new time only then.
  return (
    <ReactPlayer
      ref={mediaRef}
      src={url}
      controls
      width="100%"
      height="100%"
      onReady={onReady}
      onLoadedMetadata={onReady}
      onTimeUpdate={reportTime}
      onSeeked={reportTime}
      onEnded={onEnded}
      onError={onError}
    />
  )
}
