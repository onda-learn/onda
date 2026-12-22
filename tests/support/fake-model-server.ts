import { FAKE_LONG_REPLY, FAKE_REPLY, startFakeModel } from './fake-model.ts'

// Runs the fake OpenAI-compatible model as its own process, for the browser journey that needs a model.
// A message that asks for "slow" gets a long reply that a learner can stop midway; any other gets a short one.
await startFakeModel(
  (request) => (request.body.messages.at(-1)?.content.toLowerCase().includes('slow') ? { parts: FAKE_LONG_REPLY.parts, pauseMs: 400 } : { parts: FAKE_REPLY.parts, pauseMs: 250 }),
  Number(process.env.FAKE_MODEL_PORT),
)
console.log('fake model ready')
