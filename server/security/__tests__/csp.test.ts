import { describe, expect, it } from 'vitest'
import { classifyVideoUrl, videoFrameHosts } from '@/server/lessons/video-url'
import { contentSecurityPolicy } from '@/server/security/csp'
import { acceptedVideoUrls } from '@/server/lessons/__tests__/video-url-cases'

const frameSrc = (policy: string) =>
  policy
    .split(';')
    .map((d) => d.trim().split(/\s+/))
    .filter(([name]) => name === 'frame-src')
    .flatMap(([, ...hosts]) => hosts)

describe('contentSecurityPolicy (E01-REQ-04.3)', () => {
  it('lists the frame hosts of the allow-list and no other frame host', () => {
    expect(frameSrc(contentSecurityPolicy()).sort()).toEqual([...videoFrameHosts].sort())
  })

  it('needs a frame host only for the providers that embed a frame', () => {
    const embedding = new Set(acceptedVideoUrls.filter((c) => classifyVideoUrl(c.url).ok).map((c) => c.provider))
    expect(embedding.has('youtube') && embedding.has('vimeo')).toBe(true)
    expect(videoFrameHosts).toHaveLength(2)
    expect(videoFrameHosts.every((h) => h.startsWith('https://'))).toBe(true)
  })
})
