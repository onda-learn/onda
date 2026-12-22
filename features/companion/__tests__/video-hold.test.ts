import { describe, expect, it } from 'vitest'
import { holdVideo, type Media } from '@/features/companion/video-hold'

function media(playing: boolean, currentTime = 12.4) {
  const log: string[] = []
  const el: Media = {
    paused: !playing,
    currentTime,
    pause() {
      log.push('pause')
      el.paused = true
    },
    play() {
      log.push('play')
      el.paused = false
      return Promise.resolve()
    },
  }
  return { el, log }
}

describe('holdVideo (E04-REQ-24)', () => {
  it('pauses a playing video and plays it again at the same position', () => {
    const { el, log } = media(true)
    const hold = holdVideo(el)
    expect(hold.seconds).toBe(12.4)
    expect(el.paused).toBe(true)
    el.currentTime = 30
    hold.release()
    expect(log).toEqual(['pause', 'play'])
    expect(el.currentTime).toBe(12.4)
  })

  it('leaves a paused video paused', () => {
    const { el, log } = media(false)
    holdVideo(el).release()
    expect(log).toEqual([])
    expect(el.currentTime).toBe(12.4)
  })

  it('does nothing without a player', () => {
    const hold = holdVideo(null)
    expect(hold.seconds).toBeUndefined()
    expect(() => hold.release()).not.toThrow()
  })

  it('ignores a browser that refuses to play', async () => {
    const { el } = media(true)
    el.play = () => Promise.reject(new Error('blocked'))
    const hold = holdVideo(el)
    expect(() => hold.release()).not.toThrow()
    await Promise.resolve()
  })
})
