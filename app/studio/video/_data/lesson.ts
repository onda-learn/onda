import type { VideoLesson } from '@/features/learning/components/lesson-video-view'
import { activityHrefs } from '../../_lib/activities'

export const lesson: VideoLesson = {
  lessonTitle: 'Ask without leading',
  videoTitle: 'Ask without leading',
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
