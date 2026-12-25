import type { VideoLesson } from '@/features/learning/components/lesson-video-view'
import { activityHrefs, activityTitles } from '../../_lib/activities'

export const lesson: VideoLesson = {
  lessonTitle: 'Ask without leading',
  videoTitle: 'Watch the question land',
  activityTitle: 'Watch the question land',
  activityDescription: 'One minute: the same moment, asked two ways.',
  activityTitles,
  hint: 'Both questions are about being late. Which one gives your colleague more room to tell the story?',
  activityIndex: 2,
  activityCount: activityHrefs.length,
  activityHrefs,
  completed: [true, false, false],
}

// Longer than most passages, to show how a caption wraps on a narrow phone.
export const captions: Record<string, string> = {
  en: 'So I asked what had happened on the way in, and then I waited. It took a while before anyone spoke.',
  vi: 'Thế là tôi hỏi chuyện gì đã xảy ra trên đường đến, rồi tôi chờ. Phải một lúc sau mới có người lên tiếng.',
}
