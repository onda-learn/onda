import type { MayMemory } from '@/features/companion/services/may-memory'

export const memory: MayMemory = {
  memories: [
    { id: '00000000-0000-4000-8000-000000000001', body: 'Leads a team of five at a logistics company.' },
    { id: '00000000-0000-4000-8000-000000000002', body: 'Likes short lessons on the bus.' },
    { id: '00000000-0000-4000-8000-000000000003', body: 'Often mixes up open and closed questions.' },
  ],
  journal: [
    {
      id: '00000000-0000-4000-8000-000000000011',
      day: '2026-12-21',
      title: 'Open and closed questions',
      body: 'Asked why closed questions end a talk. Mây suggested two open ones to try in a team meeting.',
    },
    {
      id: '00000000-0000-4000-8000-000000000012',
      day: '2026-12-18',
      title: 'Giving feedback',
      body: 'Wanted a short way to start hard feedback. Mây offered a three-step opener.',
    },
  ],
}

export const longMemory: MayMemory = {
  memories: [
    {
      id: '00000000-0000-4000-8000-000000000021',
      body: 'Works as a regional operations manager for a retail chain with forty stores and wants practice with long, careful conversations with store managers.'.repeat(
        2,
      ),
    },
  ],
  journal: [
    {
      id: '00000000-0000-4000-8000-000000000022',
      day: '2026-12-20',
      title: 'Preparing a performance review conversation with a long-serving colleague',
      body: 'Asked how to open a review with a colleague who has worked there for fifteen years and dislikes surprises. Mây suggested sharing the topics ahead of time and starting with what is going well, then moving to two concrete examples. '.repeat(
        2,
      ),
    },
  ],
}
