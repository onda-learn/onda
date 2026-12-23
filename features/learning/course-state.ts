export type CourseState = 'new' | 'started' | 'done'

export const courseState = (done: number, total: number): CourseState =>
  total > 0 && done >= total ? 'done' : done > 0 ? 'started' : 'new'
