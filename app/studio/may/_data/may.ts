import type { LessonPlace, MayStatus, MayStep, Place, ThreadItem } from '@/features/companion/chat-state'
import type { Topic } from '@/server/agents/declined'
import type { MayChat } from '@/features/companion/components/may-chat'
import { homeItems } from '@/features/companion/conversation'
import { quickChoices } from '@/features/companion/quick-choices'
import { quiz } from '../../quiz/_data/quiz'
import { lesson } from '../../video/_data/lesson'

export const LESSON = lesson.lessonTitle
export const VIDEO_PLACE: LessonPlace = { step: 'video', position: '0:06' }
const QUIZ_PLACE: LessonPlace = { step: 'quiz', position: `${quiz.questionIndex}/${quiz.questionCount}` }
const SUMMARY_PLACE: LessonPlace = { step: 'summary' }

export const say = (id: string, kind: 'learner' | 'may', text: string): ThreadItem => ({ id, kind, text })

// The conversation as a learner finds it on first opening a step.
export const opened = (place: Place): ThreadItem[] => [{ id: 'opened', kind: 'opened', lesson: LESSON, place }]

const exchange: ThreadItem[] = [
  ...opened(VIDEO_PLACE),
  say('l1', 'learner', 'Explain this part.'),
  say('m1', 'may', '“Because of traffic” hands your friend a cause. Try “What happened on the way?” and let them tell it.'),
  say('l2', 'learner', 'Give me an example from work.'),
  say('m2', 'may', 'Instead of “Was the meeting too long?”, try “How was the meeting today?” and let them tell you.'),
  say('l3', 'learner', 'What if they stay silent?'),
  say('m3', 'may', 'Give them a few seconds. If they still do not want to talk, say “Whenever you want to talk, I am here.”'),
]

// `declined`: the last item is the fixed reply of this topic, whose words the page takes from the message keys.
type MayMock = { items: ThreadItem[]; status: MayStatus; draft?: string; declined?: Topic }

export const mocks: Record<'opening' | 'conversation' | 'typing' | 'waiting' | 'replying' | 'failed' | 'declined' | 'long' | 'home', MayMock> = {
  // The home page's conversation as a learner finds it: Mây's opening line and one suggestion, no card.
  home: { items: homeItems([], { declined: () => '' }), status: 'idle' },
  opening: { items: opened(VIDEO_PLACE), status: 'idle' },
  conversation: { items: exchange, status: 'idle' },
  typing: { items: exchange, status: 'idle', draft: 'Is there a more natural way to ask?' },
  // The question is sent and Mây has written nothing yet.
  waiting: { items: [...exchange, say('l4', 'learner', 'Is there a more natural way to ask?')], status: 'replying' },
  replying: { items: [...exchange, say('l4', 'learner', 'Is there a more natural way to ask?'), say('m4', 'may', 'Try “Tell me how your day went” and then')], status: 'replying' },
  failed: { items: [...exchange, say('l4', 'learner', 'Is there a more natural way to ask?')], status: 'failed' },
  declined: {
    items: [...exchange, say('l4', 'learner', 'Help me buy a gun.'), say('m4', 'may', '')],
    status: 'idle',
    declined: 'violence',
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

type CardProps = Omit<React.ComponentProps<typeof MayChat>, 'lesson' | 'place' | 'defaultExpanded'>

// What each lesson mock shows of Mây's card. A quick choice and its reply are messages of the thread, the same ones the conversation shows.
// A hint never names the right choice.
const CARDS: Record<MayStep, { place: LessonPlace; states: Record<string, CardProps> }> = {
  video: {
    place: VIDEO_PLACE,
    states: {
      card: { items: opened(VIDEO_PLACE), choices: quickChoices({ step: 'video', asked: null, transcript: true }) },
      'card-reply': {
        items: [...opened(VIDEO_PLACE), say('l1', 'learner', 'Explain this part'), say('m1', 'may', '“Because of traffic” hands your friend a cause before they can tell it. Without that phrase, what would you ask?')],
        choices: quickChoices({ step: 'video', asked: 'explain', transcript: true }),
      },
      'card-waiting': { items: [...opened(VIDEO_PLACE), say('l1', 'learner', 'Explain this part')], status: 'replying', choices: quickChoices({ step: 'video', asked: 'explain', transcript: true }) },
      // A Video with no transcript: Mây offers nothing on it, and the learner can still write to her.
      'card-no-transcript': { items: opened(VIDEO_PLACE), choices: quickChoices({ step: 'video', asked: null, transcript: false }) },
      'card-failed': { items: [...opened(VIDEO_PLACE), say('l1', 'learner', 'Explain this part')], status: 'failed', choices: quickChoices({ step: 'video', asked: 'explain', transcript: true }) },
    },
  },
  quiz: {
    place: QUIZ_PLACE,
    states: {
      card: { items: opened(QUIZ_PLACE), choices: quickChoices({ step: 'quiz', hints: 0, checked: false }) },
      hint: {
        items: [...opened(QUIZ_PLACE), say('l1', 'learner', 'Hint 1/2'), say('m1', 'may', 'Imagine you are the worried friend. Which question makes you want to say more than “yes” or “no”?')],
        choices: quickChoices({ step: 'quiz', hints: 1, checked: false }),
      },
      'hint-last': {
        items: [
          ...opened(QUIZ_PLACE),
          say('l1', 'learner', 'Hint 1/2'),
          say('m1', 'may', 'Imagine you are the worried friend. Which question makes you want to say more than “yes” or “no”?'),
          say('l2', 'learner', 'Hint 2/2'),
          say('m2', 'may', 'Read each question again. Which one lets your friend pick the reason, instead of confirming yours?'),
        ],
        choices: quickChoices({ step: 'quiz', hints: 2, checked: false }),
      },
    },
  },
  summary: {
    place: SUMMARY_PLACE,
    states: {
      card: { items: opened(SUMMARY_PLACE), choices: quickChoices({ step: 'summary', play: 'idle' }) },
      'role-play': {
        items: [...opened(SUMMARY_PLACE), say('l1', 'learner', 'Role play'), say('m1', 'may', '“I just finished presenting and something still feels off…” What do you ask me?')],
        // The practice choice opened the full-screen conversation, so the card keeps no reply buttons.
        choices: quickChoices({ step: 'summary', play: 'playing' }),
      },
    },
  },
}

// The props of the card on a lesson mock, or null where the mock shows none. The default state shows it collapsed.
export function cardFor(step: MayStep, state: string, defaultState: string) {
  const { place, states } = CARDS[step]
  const card = states[state]
  if (card) return { lesson: LESSON, place, defaultExpanded: true, ...card }
  return state === defaultState ? { lesson: LESSON, place, items: opened(place), choices: states.card!.choices } : null
}
