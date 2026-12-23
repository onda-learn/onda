import { imageUrlsBySlide } from '@/features/learning/services/slide-image-reads'
import type { ImageReads } from '@/features/lessons/services/draft-view'
import { imageFactsOfContents } from '@/server/privileged/slide-images-server'

// The draft view's image reads for the app: the files' facts for the ready list, and signed links for the pictures.
export const serverImageReads: ImageReads = { facts: imageFactsOfContents, urls: imageUrlsBySlide }
