// The step to replay for a Quiz: the last Video or Slides before it, or the first step when none comes before.
export const replayPositionOf = (activities: { kind: string; position: number }[], quizPosition: number) =>
  activities.findLast((a) => (a.kind === 'video' || a.kind === 'slides') && a.position < quizPosition)?.position ?? 1
