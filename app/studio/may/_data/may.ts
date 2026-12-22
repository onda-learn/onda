import type { MayStatus, Place, ThreadItem } from '@/features/companion/chat-state'
import { lesson } from '../../video/_data/lesson'

export const LESSON = lesson.lessonTitle
export const VIDEO_PLACE: Place = { step: 'video', position: '0:06' }

// The conversation as a learner finds it on first opening a step.
export const opened = (place: Place): ThreadItem[] => [{ id: 'opened', kind: 'opened', lesson: LESSON, place }]

const say = (id: string, kind: 'learner' | 'may', text: string): ThreadItem => ({ id, kind, text })

const exchange: ThreadItem[] = [
  ...opened(VIDEO_PLACE),
  say('l1', 'learner', 'Explain this part.'),
  say('m1', 'may', '“Because of traffic” hands your friend a cause. Try “What happened on the way?” and let them tell it.'),
  say('l2', 'learner', 'Give me an example from work.'),
  say('m2', 'may', 'Instead of “Was the meeting too long?”, try “How was the meeting today?” and let them tell you.'),
  say('l3', 'learner', 'What if they stay silent?'),
  say('m3', 'may', 'Give them a few seconds. If they still do not want to talk, say “Whenever you want to talk, I am here.”'),
]

type MayMock = { items: ThreadItem[]; status: MayStatus; draft?: string }

export const mocks: Record<'opening' | 'conversation' | 'typing' | 'replying' | 'failed' | 'declined' | 'long', MayMock> = {
  opening: { items: opened(VIDEO_PLACE), status: 'idle' },
  conversation: { items: exchange, status: 'idle' },
  typing: { items: exchange, status: 'idle', draft: 'Is there a more natural way to ask?' },
  replying: { items: [...exchange, say('l4', 'learner', 'Is there a more natural way to ask?'), say('m4', 'may', 'Try “Tell me how your day went” and then')], status: 'replying' },
  failed: { items: [...exchange, say('l4', 'learner', 'Is there a more natural way to ask?')], status: 'failed' },
  declined: {
    items: [...exchange, say('l4', 'learner', 'Who should I vote for?'), say('m4', 'may', 'That is outside what I can help with. Shall we go back to the lesson?')],
    status: 'idle',
  },
  long: {
    items: [
      ...opened(VIDEO_PLACE),
      say('l1', 'learner', 'Mình hay hỏi “Bạn đến muộn vì kẹt xe à?” và người kia chỉ trả lời “ừ”. Làm sao để một người bạn thấy đủ thoải mái mà kể cả câu chuyện phía sau việc đến muộn, chứ không chỉ gật đầu cho xong?'),
      say('m1', 'may', 'Câu hỏi của bạn đã gợi sẵn một nguyên nhân, nên người kia chỉ cần xác nhận. Thử hỏi “Trên đường có chuyện gì vậy?” rồi dừng lại vài giây để họ tự chọn điều muốn kể.\n\nNếu họ vẫn ngập ngừng, bạn có thể nói “Khi nào muốn kể, mình sẵn sàng nghe nhé.” Cách này cho người kia quyền quyết định, và họ thường kể nhiều hơn so với khi bị hỏi dồn.'),
      say('l2', 'learner', 'https://example.com/một-đường-dẫn-rất-dài-không-có-khoảng-trắng-để-thử-việc-xuống-dòng-trong-khung-chat-hẹp'),
      say('m2', 'may', 'Mình chưa mở được đường dẫn, nhưng nếu nó nói về câu hỏi mở thì ý chính vẫn là: hỏi về trải nghiệm, không hỏi để xác nhận một phỏng đoán.'),
      say('l3', 'learner', 'Cho mình thêm một ví dụ nữa.'),
      say('m3', 'may', 'Thay vì “Dự án khó lắm đúng không?”, thử “Dự án đang diễn ra thế nào?”. Câu thứ hai không đoán trước câu trả lời.'),
      say('l4', 'learner', 'Còn khi người kia đang vội thì sao?'),
      say('m4', 'may', 'Khi người kia đang vội, hãy nói rõ bạn chỉ cần một phút: “Bạn kể mình nghe một điều khiến bạn lo nhất nhé?” Một câu hỏi mở và ngắn vẫn đủ.'),
    ],
    status: 'idle',
  },
}
