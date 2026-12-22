// The part of a media element that the conversation uses. The lesson's player is one.
export type Media = { paused: boolean; currentTime: number; pause(): void; play(): Promise<void> | void }

// Pauses a video while the conversation is open. `release` puts it back: the same position, playing only if it was playing.
export function holdVideo(media: Media | null | undefined): { seconds: number | undefined; release: () => void } {
  if (!media) return { seconds: undefined, release: () => {} }
  const seconds = media.currentTime
  const wasPlaying = !media.paused
  if (wasPlaying) media.pause()
  return {
    seconds,
    release: () => {
      if (Math.abs(media.currentTime - seconds) > 1) media.currentTime = seconds
      if (wasPlaying) void Promise.resolve(media.play()).catch(() => {})
    },
  }
}
