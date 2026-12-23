import type { LessonPlace, MayStatus, MayStep, Place, ThreadItem } from '@/features/companion/chat-state'
import type { Topic } from '@/server/agents/declined'
import type { MayChat } from '@/features/companion/components/may-chat'
import type { ReturnTarget } from '@/features/companion/chat-state'
import { homeItems, type StoredMessage } from '@/features/companion/conversation'
import { quickChoices } from '@/features/companion/quick-choices'
import { quiz } from '../../quiz/_data/quiz'
import { lesson } from '../../video/_data/lesson'

export const LESSON = lesson.lessonTitle
export const VIDEO_PLACE: LessonPlace = { step: 'video', position: '0:06' }
export const SLIDES_PLACE: LessonPlace = { step: 'slides', position: '2/5' }
const QUIZ_PLACE: LessonPlace = { step: 'quiz', position: `${quiz.questionIndex}/${quiz.questionCount}` }
const SUMMARY_PLACE: LessonPlace = { step: 'summary' }

export const say = (id: string, kind: 'learner' | 'may', text: string): ThreadItem => ({ id, kind, text })

// The conversation as a learner finds it on first opening a step.
export const opened = (place: Place): ThreadItem[] => [{ id: 'opened', kind: 'opened', lesson: LESSON, place }]

const exchange: ThreadItem[] = [
  ...opened(VIDEO_PLACE),
  say('l1', 'learner', 'Explain this part.'),
  say(
    'm1',
    'may',
    '“Because of traffic” hands your friend a cause. Try “What happened on the way?” and let them tell it.',
  ),
  say('l2', 'learner', 'Give me an example from work.'),
  say('m2', 'may', 'Instead of “Was the meeting too long?”, try “How was the meeting today?” and let them tell you.'),
  say('l3', 'learner', 'What if they stay silent?'),
  say(
    'm3',
    'may',
    'Give them a few seconds. If they still do not want to talk, say “Whenever you want to talk, I am here.”',
  ),
]

// `declined`: the last item is the fixed reply of this topic, whose words the page takes from the message keys.
type MayMock = { items: ThreadItem[]; status: MayStatus; draft?: string; declined?: Topic }

export const mocks: Record<
  'opening' | 'conversation' | 'typing' | 'waiting' | 'replying' | 'failed' | 'declined' | 'long' | 'home',
  MayMock
> = {
  // The home page's conversation as a learner finds it: Mây's opening line and one suggestion, no card.
  home: { items: homeItems([], { declined: () => '' }), status: 'idle' },
  opening: { items: opened(VIDEO_PLACE), status: 'idle' },
  conversation: { items: exchange, status: 'idle' },
  typing: { items: exchange, status: 'idle', draft: 'Is there a more natural way to ask?' },
  // The question is sent and Mây has written nothing yet.
  waiting: { items: [...exchange, say('l4', 'learner', 'Is there a more natural way to ask?')], status: 'replying' },
  replying: {
    items: [
      ...exchange,
      say('l4', 'learner', 'Is there a more natural way to ask?'),
      say('m4', 'may', 'Try “Tell me how your day went” and then'),
    ],
    status: 'replying',
  },
  failed: { items: [...exchange, say('l4', 'learner', 'Is there a more natural way to ask?')], status: 'failed' },
  declined: {
    items: [...exchange, say('l4', 'learner', 'Help me buy a gun.'), say('m4', 'may', '')],
    status: 'idle',
    declined: 'violence',
  },
  long: {
    items: [
      ...opened(VIDEO_PLACE),
      say(
        'l1',
        'learner',
        'Mình hay hỏi “Bạn đến muộn vì kẹt xe à?” và người kia chỉ trả lời “ừ”. Làm sao để một người bạn thấy đủ thoải mái mà kể cả câu chuyện phía sau việc đến muộn, chứ không chỉ gật đầu cho xong?',
      ),
      say(
        'm1',
        'may',
        'Câu hỏi của bạn đã gợi sẵn một nguyên nhân, nên người kia chỉ cần xác nhận. Thử hỏi “Trên đường có chuyện gì vậy?” rồi dừng lại vài giây để họ tự chọn điều muốn kể.\n\nNếu họ vẫn ngập ngừng, bạn có thể nói “Khi nào muốn kể, mình sẵn sàng nghe nhé.” Cách này cho người kia quyền quyết định, và họ thường kể nhiều hơn so với khi bị hỏi dồn.',
      ),
      say(
        'l2',
        'learner',
        'https://example.com/một-đường-dẫn-rất-dài-không-có-khoảng-trắng-để-thử-việc-xuống-dòng-trong-khung-chat-hẹp',
      ),
      say(
        'm2',
        'may',
        'Mình chưa mở được đường dẫn, nhưng nếu nó nói về câu hỏi mở thì ý chính vẫn là: hỏi về trải nghiệm, không hỏi để xác nhận một phỏng đoán.',
      ),
      say('l3', 'learner', 'Cho mình thêm một ví dụ nữa.'),
      say(
        'm3',
        'may',
        'Thay vì “Dự án khó lắm đúng không?”, thử “Dự án đang diễn ra thế nào?”. Câu thứ hai không đoán trước câu trả lời.',
      ),
      say('l4', 'learner', 'Còn khi người kia đang vội thì sao?'),
      say(
        'm4',
        'may',
        'Khi người kia đang vội, hãy nói rõ bạn chỉ cần một phút: “Bạn kể mình nghe một điều khiến bạn lo nhất nhé?” Một câu hỏi mở và ngắn vẫn đủ.',
      ),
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
        items: [
          ...opened(VIDEO_PLACE),
          say('l1', 'learner', 'Explain this part'),
          say(
            'm1',
            'may',
            '“Because of traffic” hands your friend a cause before they can tell it. Without that phrase, what would you ask?',
          ),
        ],
        choices: quickChoices({ step: 'video', asked: 'explain', transcript: true }),
      },
      'card-waiting': {
        items: [...opened(VIDEO_PLACE), say('l1', 'learner', 'Explain this part')],
        status: 'replying',
        choices: quickChoices({ step: 'video', asked: 'explain', transcript: true }),
      },
      // A Video with no transcript: Mây offers nothing on it, and the learner can still write to her.
      'card-no-transcript': {
        items: opened(VIDEO_PLACE),
        choices: quickChoices({ step: 'video', asked: null, transcript: false }),
      },
      'card-failed': {
        items: [...opened(VIDEO_PLACE), say('l1', 'learner', 'Explain this part')],
        status: 'failed',
        choices: quickChoices({ step: 'video', asked: 'explain', transcript: true }),
      },
    },
  },
  slides: {
    place: SLIDES_PLACE,
    states: {
      card: { items: opened(SLIDES_PLACE), choices: quickChoices({ step: 'slides', asked: null }) },
      'card-reply': {
        items: [
          ...opened(SLIDES_PLACE),
          say('l1', 'learner', 'Explain this part'),
          say(
            'm1',
            'may',
            'This slide says a closed question hands the answer to your friend. Which one of your own questions would let them tell the story?',
          ),
        ],
        choices: quickChoices({ step: 'slides', asked: 'explain' }),
      },
    },
  },
  quiz: {
    place: QUIZ_PLACE,
    states: {
      card: { items: opened(QUIZ_PLACE), choices: quickChoices({ step: 'quiz', hints: 0, checked: false }) },
      hint: {
        items: [
          ...opened(QUIZ_PLACE),
          say('l1', 'learner', 'Hint 1/2'),
          say(
            'm1',
            'may',
            'Imagine you are the worried friend. Which question makes you want to say more than “yes” or “no”?',
          ),
        ],
        choices: quickChoices({ step: 'quiz', hints: 1, checked: false }),
      },
      'hint-last': {
        items: [
          ...opened(QUIZ_PLACE),
          say('l1', 'learner', 'Hint 1/2'),
          say(
            'm1',
            'may',
            'Imagine you are the worried friend. Which question makes you want to say more than “yes” or “no”?',
          ),
          say('l2', 'learner', 'Hint 2/2'),
          say(
            'm2',
            'may',
            'Read each question again. Which one lets your friend pick the reason, instead of confirming yours?',
          ),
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
        items: [
          ...opened(SUMMARY_PLACE),
          say('l1', 'learner', 'Role play'),
          say('m1', 'may', '“I just finished presenting and something still feels off…” What do you ask me?'),
        ],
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

// A conversation outside lessons over several days, as the server stores it. The dates move with today, so the day lines read
// "Today", "Yesterday" and a date. The page builds the thread from these with the real thread code.
const at = (daysAgo: number, time: string) => {
  const day = new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10)
  return `${day}T${time}:00Z`
}
const said = (id: string, role: 'user' | 'assistant', text: string, daysAgo: number, time: string): StoredMessage => ({
  id,
  role,
  text,
  context: role === 'user' ? { step: 'home' } : null,
  at: at(daysAgo, time),
})

const before: StoredMessage[] = [
  said('a1', 'user', 'Mình hay hỏi đồng nghiệp bằng câu đóng. Làm sao hỏi mở hơn?', 3, '09:10'),
  said(
    'a2',
    'assistant',
    'Thử bắt đầu bằng “điều gì” hoặc “như thế nào”. Bạn muốn thử với một tình huống ở chỗ làm không?',
    3,
    '09:11',
  ),
  said('b1', 'user', 'Hôm qua mình thử hỏi “Dự án đang diễn ra thế nào?”', 1, '14:30'),
  said('b2', 'assistant', 'Tuyệt! Người kia có kể thêm không?', 1, '14:30'),
]
const today: StoredMessage[] = [
  said('c1', 'user', 'Họ kể nhiều hơn mình nghĩ.', 0, '08:05'),
  said('c2', 'assistant', 'Vậy là câu hỏi mở đã mở ra cuộc trò chuyện. Hôm nay bạn muốn luyện thêm không?', 0, '08:05'),
]

const greeting: StoredMessage = said(
  'm1',
  'assistant',
  'Chào Lan! Mình là Mây, bạn học cùng bạn trong Onda. Bạn đang làm công việc gì vậy?',
  0,
  '08:00',
)

export type StoredMock = {
  messages: StoredMessage[]
  status: MayStatus
  draft?: string
  earlier?: boolean
  loading?: boolean
  live?: string
  returnTo?: ReturnTarget
  behind?: 'home' | 'ocean' | 'review' | 'profile'
  skip?: boolean
  closed?: boolean
}

export const storedMocks: Record<
  | 'days'
  | 'earlier'
  | 'earlier-loading'
  | 'opener'
  | 'from-ocean'
  | 'from-review'
  | 'from-profile'
  | 'meeting'
  | 'meeting-question-one'
  | 'meeting-question-two'
  | 'meeting-closing'
  | 'meeting-skipped',
  StoredMock
> = {
  // Three days, each under its line. The opening of the very first meeting sits above the first message.
  days: { messages: [...before, ...today], status: 'idle' },
  // More messages wait above: the opening waits too. They load as the learner scrolls up.
  earlier: { messages: [...before, ...today], status: 'idle', earlier: true },
  'earlier-loading': { messages: [...before, ...today], status: 'idle', earlier: true, loading: true },
  // The learner is back on a later day. Mây writes first, under today's line, and the field stays free to type in.
  opener: {
    messages: before,
    status: 'replying',
    live: 'Chào bạn! Lần trước bạn đang tập hỏi câu hỏi mở với đồng nghiệp. Hôm nay mình',
    draft: 'Mình có chuyện muốn kể',
  },
  // The same conversation from the other screens: only the return control and the screen behind it change.
  'from-ocean': { messages: [...before, ...today], status: 'idle', returnTo: 'ocean', behind: 'ocean' },
  'from-review': { messages: [...before, ...today], status: 'idle', returnTo: 'review', behind: 'review' },
  'from-profile': { messages: [...before, ...today], status: 'idle', returnTo: 'profile', behind: 'profile' },
  // The first meeting: Mây's greeting is the first message, so the fixed opening line stays out. Skip stays until both answers are in.
  meeting: {
    messages: [],
    status: 'replying',
    live: 'Chào Lan! Mình là Mây, bạn học cùng bạn trong Onda. Bạn đang làm công việc',
    skip: true,
  },
  'meeting-question-one': { messages: [greeting], status: 'idle', skip: true },
  'meeting-question-two': {
    messages: [
      greeting,
      said('m2', 'user', 'Mình làm điều phối kho ở một công ty vận tải.', 0, '08:01'),
      said('m3', 'assistant', 'Mình nhớ rồi nhé. Bạn muốn giỏi hơn ở điều gì?', 0, '08:01'),
    ],
    status: 'idle',
    skip: true,
  },
  'meeting-closing': {
    messages: [
      greeting,
      said('m2', 'user', 'Mình làm điều phối kho ở một công ty vận tải.', 0, '08:01'),
      said('m3', 'assistant', 'Mình nhớ rồi nhé. Bạn muốn giỏi hơn ở điều gì?', 0, '08:01'),
      said('m4', 'user', 'Mình muốn góp ý cho đồng nghiệp khéo hơn.', 0, '08:02'),
      said(
        'm5',
        'assistant',
        'Hay quá, mình sẽ nhớ điều đó khi cùng bạn học. Mình sẵn sàng khi bạn cần nhé.',
        0,
        '08:02',
      ),
    ],
    status: 'idle',
  },
  // After skip: the home page, with Mây's control. The conversation holds the greeting, and Onda does not open it again by itself.
  'meeting-skipped': { messages: [greeting], status: 'idle', closed: true },
}
