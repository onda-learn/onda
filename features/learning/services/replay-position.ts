// The step to replay for a Quiz: the last Video before it, or the first step when none comes before.
export const replayPositionOf = (activities: { kind: string; position: number }[], quizPosition: number) =>
  activities.findLast((a) => a.kind === 'video' && a.position < quizPosition)?.position ?? 1
