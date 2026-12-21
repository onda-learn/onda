import { videoFrameHosts } from '@/server/lessons/video-url'

// Only frame-src is set: the player's frames are the one thing the policy must name (ADR-0013).
export const contentSecurityPolicy = () => `frame-src ${videoFrameHosts.join(' ')}`
