// One list of video URLs, shared by the classifier test and the publication test (implementation rules).
export const acceptedVideoUrls = [
  { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', provider: 'youtube' },
  { url: 'https://youtube.com/watch?v=dQw4w9WgXcQ&t=30s', provider: 'youtube' },
  { url: 'https://m.youtube.com/watch?v=dQw4w9WgXcQ', provider: 'youtube' },
  { url: 'https://youtu.be/dQw4w9WgXcQ', provider: 'youtube' },
  { url: 'https://vimeo.com/76979871', provider: 'vimeo' },
  { url: 'https://www.vimeo.com/76979871', provider: 'vimeo' },
  { url: 'https://videos.example.com/clips/intro.mp4', provider: 'mp4' },
  { url: 'https://videos.example.com/clips/intro.mp4?token=abc', provider: 'mp4' },
  { url: 'https://videos.example.com/stream/master.m3u8', provider: 'hls' },
] as const

export const rejectedVideoUrls = [
  { url: 'http://www.youtube.com/watch?v=dQw4w9WgXcQ', reason: 'not_https' },
  { url: 'http://videos.example.com/intro.mp4', reason: 'not_https' },
  { url: '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>', reason: 'embed_code' },
  { url: 'https://www.youtube.com/embed/dQw4w9WgXcQ', reason: 'embed_code' },
  { url: 'https://player.vimeo.com/video/76979871', reason: 'embed_code' },
  { url: 'https://www.dailymotion.com/video/x7tgad0', reason: 'unsupported_host' },
  { url: 'https://example.com/page.html', reason: 'unsupported_host' },
  { url: 'https://www.youtube.com/live/dQw4w9WgXcQ', reason: 'live' },
  { url: 'https://www.youtube.com/watch', reason: 'unsupported_host' },
  { url: 'https://vimeo.com/channels/staffpicks', reason: 'unsupported_host' },
  { url: 'not a url', reason: 'not_a_url' },
  { url: '', reason: 'not_a_url' },
] as const
