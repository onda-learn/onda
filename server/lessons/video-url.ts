export type VideoProvider = 'youtube' | 'vimeo' | 'mp4' | 'hls'
export type VideoUrlRejection = 'not_a_url' | 'embed_code' | 'not_https' | 'live' | 'unsupported_host'
export type VideoUrlResult = { ok: true; provider: VideoProvider } | { ok: false; reason: VideoUrlRejection }

const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com'])
const vimeoHosts = new Set(['vimeo.com', 'www.vimeo.com'])
const no = (reason: VideoUrlRejection): VideoUrlResult => ({ ok: false, reason })

// The hosts whose frames a provider's player loads. mp4 and hls play in a <video> element and need no frame.
// ADR-0013 decision 8: the Content Security Policy is built from this list, so a new provider changes both.
export const videoFrameHosts = ['https://www.youtube.com', 'https://player.vimeo.com'] as const

// ADR-0013: the one place that decides which links a Video accepts. It only reads the text; it never fetches the URL.
export function classifyVideoUrl(input: string): VideoUrlResult {
  const text = input.trim()
  if (text.includes('<')) return no('embed_code')
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return no('not_a_url')
  }
  if (url.protocol !== 'https:') return no('not_https')

  const host = url.hostname.toLowerCase()
  const path = url.pathname.toLowerCase()
  if (host === 'player.vimeo.com' || (youtubeHosts.has(host) && path.startsWith('/embed/'))) return no('embed_code')
  if (youtubeHosts.has(host)) {
    if (path.startsWith('/live/')) return no('live')
    return path === '/watch' && url.searchParams.get('v') ? { ok: true, provider: 'youtube' } : no('unsupported_host')
  }
  if (host === 'youtu.be') return /^\/[\w-]+$/.test(path) ? { ok: true, provider: 'youtube' } : no('unsupported_host')
  if (vimeoHosts.has(host)) return /^\/\d+$/.test(path) ? { ok: true, provider: 'vimeo' } : no('unsupported_host')
  if (path.endsWith('.mp4')) return { ok: true, provider: 'mp4' }
  if (path.endsWith('.m3u8')) return { ok: true, provider: 'hls' }
  return no('unsupported_host')
}
