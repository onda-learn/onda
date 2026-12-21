import { describe, expect, it } from 'vitest'
import { classifyVideoUrl } from '../video-url.ts'
import { acceptedVideoUrls, rejectedVideoUrls } from './video-url-cases.ts'

describe('classifyVideoUrl', () => {
  it.each(acceptedVideoUrls)('accepts $url as $provider', ({ url, provider }) => {
    expect(classifyVideoUrl(url)).toEqual({ ok: true, provider })
  })

  it.each(rejectedVideoUrls)('rejects "$url" as $reason', ({ url, reason }) => {
    expect(classifyVideoUrl(url)).toEqual({ ok: false, reason })
  })
})
