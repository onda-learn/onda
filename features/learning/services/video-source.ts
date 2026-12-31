import { classifyVideoUrl } from '@/server/lessons/video-url'

// A link the author typed must pass the classifier; a signed link of an uploaded video was made by the server (ADR-0013).
export const isPlayable = (url: string | null, signed: boolean) => url !== null && (signed || classifyVideoUrl(url).ok)

// A failed upload asks for a new link once; a second failure in a row is the error state.
export const mayRenew = (signed: boolean, renewals: number) => signed && renewals < 1

// A video counts as watched at 90% of its length. A length the player does not know never counts.
export const watchedEnough = (seconds: number, duration: number | undefined) =>
  duration !== undefined && Number.isFinite(duration) && duration > 0 && seconds >= duration * 0.9
