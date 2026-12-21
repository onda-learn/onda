import type { SeedCourse, SeedLesson } from './types.ts'

// Sample content for the first runnable version: workplace communication, in English.
// Every video is published on YouTube under Creative Commons Attribution (CC BY), checked 2026-12-21.
// Onda embeds the YouTube player and stores no copy. Credits, in order of use:
//   gbPPRPzB40Q  "Questions and Probing for Concreteness", Kelly Allison
//   RVJoEn0ZQwM  "Writing good interview questions for user interviews", Superbloom Design
//   vrjFhqEE3zM  "Healthcare Asking follow-up questions", Language, literacy, numeracy & cultural capability
//   8EVIXlVMA1Q  "The Art of Asking Questions 7 C's #6: Clarify", Brighton Leadership
//   ufkdj4VqLso  "What to Say in Your First One on One Meeting as a New Manager", LeDuc Leadership & Media Group
//   mQNSojz-5I8  "Leading Effective One on One Meetings Practical Skills", iStudy
//   CXOV7xZHY6I  "Healthcare Active listening", Language, literacy, numeracy & cultural capability
export const lessons: SeedLesson[] = [
  {
    key: 'open-questions-basics',
    title: 'Open and closed questions',
    goal: 'Tell an open question from a closed one and know when each helps.',
    contentLanguage: 'en',
    status: 'published',
    activities: [
      { kind: 'video', url: 'https://www.youtube.com/watch?v=gbPPRPzB40Q' },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Which one is an open question?',
            choices: [
              { text: 'Did the release go well?', explanation: 'It can be answered with one word, so it is closed.' },
              { text: 'What went well in the release?', explanation: 'It asks for a description, so it invites a full answer.', correct: true },
              { text: 'Was the release on time?', explanation: 'Yes or no is enough, so it is closed.' },
            ],
          },
          {
            prompt: 'A teammate gives one-word answers in a meeting. What is the best next step?',
            choices: [
              { text: 'Ask another yes or no question.', explanation: 'Another closed question gets another short answer.' },
              { text: 'Ask "How do you see it?"', explanation: 'An open question gives room to explain.', correct: true },
              { text: 'Move on to the next topic.', explanation: 'You lose the chance to learn what they think.' },
            ],
          },
        ],
      },
      { kind: 'video', url: 'https://www.youtube.com/watch?v=RVJoEn0ZQwM' },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'You give feedback to a colleague. Which opening keeps the talk open?',
            choices: [
              { text: 'You missed the deadline, right?', explanation: 'It pushes toward a yes and sounds like blame.' },
              { text: 'What got in the way of the deadline?', explanation: 'It asks for their view and points to causes, not blame.', correct: true },
              { text: 'Will you meet the next one?', explanation: 'It is closed and only asks for a promise.' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'follow-up-questions',
    title: 'Ask follow-up questions',
    goal: 'Use a short follow-up question to get a clear, concrete answer.',
    contentLanguage: 'en',
    status: 'published',
    activities: [
      { kind: 'video', url: 'https://www.youtube.com/watch?v=vrjFhqEE3zM' },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'A client says, "The process is confusing." Which follow-up is best?',
            choices: [
              { text: 'Which step confused you most?', explanation: 'It narrows a vague remark to a concrete step.', correct: true },
              { text: 'Is that all?', explanation: 'It closes the talk and adds no detail.' },
              { text: 'Everyone else finds it easy.', explanation: 'It is a statement, not a question, and it shuts the client down.' },
            ],
          },
        ],
      },
      { kind: 'video', url: 'https://www.youtube.com/watch?v=8EVIXlVMA1Q' },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Which swap turns "Are you happy with the plan?" into an open question?',
            choices: [
              { text: 'Do you like the plan?', explanation: 'It is still a yes or no question.' },
              { text: 'What would you change in the plan?', explanation: 'It asks for ideas, not a verdict.', correct: true },
            ],
          },
          {
            prompt: 'After you ask an open question, what should you do?',
            choices: [
              { text: 'Wait and listen to the full answer.', explanation: 'Silence gives the other person time to think.', correct: true },
              { text: 'Offer your own answer at once.', explanation: 'It cuts the other person off.' },
              { text: 'Ask a second question straight away.', explanation: 'Two questions at once confuse the answer.' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'questions-in-one-on-ones',
    title: 'Questions that open a one-on-one',
    goal: 'Start a one-on-one with a question that invites the other person to lead.',
    contentLanguage: 'en',
    status: 'published',
    activities: [
      { kind: 'video', url: 'https://www.youtube.com/watch?v=ufkdj4VqLso' },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Which question best opens a one-on-one?',
            choices: [
              { text: 'Is everything fine?', explanation: 'A yes ends the talk before it starts.' },
              { text: 'What is on your mind this week?', explanation: 'It lets the other person choose the topic.', correct: true },
            ],
          },
        ],
      },
      { kind: 'video', url: 'https://www.youtube.com/watch?v=mQNSojz-5I8' },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'Why do open questions build trust?',
            choices: [
              { text: 'They show you want to hear the other view.', explanation: 'People open up when they feel heard.', correct: true },
              { text: 'They make the talk shorter.', explanation: 'They usually make it longer, and that is fine.' },
              { text: 'They let you control the answer.', explanation: 'They do the opposite: the other person decides what to say.' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'draft-listening',
    title: 'Listen before you ask (draft)',
    goal: 'Show that you listen by asking about what the other person just said.',
    contentLanguage: 'en',
    status: 'draft',
    activities: [
      { kind: 'video', url: 'https://www.youtube.com/watch?v=CXOV7xZHY6I' },
      {
        kind: 'quiz',
        questions: [
          {
            prompt: 'What shows that you listened?',
            choices: [
              { text: 'A question that builds on the last answer.', explanation: 'It proves you took in what was said.', correct: true },
              { text: 'A question from your prepared list.', explanation: 'It can ignore what the person just said.' },
            ],
          },
        ],
      },
    ],
  },
]

export const courses: SeedCourse[] = [
  {
    title: 'Asking better questions',
    theme: 'space',
    description: 'Two short lessons on open questions and follow-ups for everyday work talks.',
    lectures: [
      { title: 'Open questions', lessons: ['open-questions-basics'] },
      { title: 'Follow-up questions', lessons: ['follow-up-questions'] },
    ],
  },
]
