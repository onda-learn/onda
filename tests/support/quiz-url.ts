import { drawQuestions } from '@/features/learning/services/draw-questions'
import { service } from '@/tests/support/onda-db'

// The URL of a Quiz step that shows one question, with a draw that picks `prompt`.
export async function quizUrl(lessonId: string, position: number, prompt: string) {
  const activity = await service
    .from('lesson_activities')
    .select('id')
    .eq('lesson_id', lessonId)
    .eq('position', position)
    .single()
  const { data } = await service.from('quiz_questions').select('id, content').eq('activity_id', activity.data!.id)
  const wanted = data!.find((q) => (q.content as { prompt: string }).prompt === prompt)!.id
  let draw = crypto.randomUUID()
  // Only the question ids matter here, so no choices are passed.
  const pool = data!.map(({ id }) => ({ id, choices: [] }))
  while (drawQuestions(pool, 1, draw)[0]!.id !== wanted) draw = crypto.randomUUID()
  return `/lessons/${lessonId}/${position}?draw=${draw}`
}
