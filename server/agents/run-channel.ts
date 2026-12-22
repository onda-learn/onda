// What a run sends over its Broadcast channel. The worker and the browser share this file, so it
// has no imports.
export const runTopic = (runId: string) => `agent-run:${runId}`

// Text in order. A retry starts a new attempt, so a reader keeps the highest attempt only.
export type TextBatch = { attempt: number; seq: number; text: string }
export type EndEvent = { status: 'completed' | 'failed' | 'cancelled'; errorCode: string | null }
