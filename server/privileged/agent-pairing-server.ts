import 'server-only'
import * as pairing from '@/server/privileged/agent-pairing'
import { createServiceClient } from '@/server/privileged/service-client'

export type { PairingAnswer } from '@/server/privileged/agent-pairing'

// Binds the service client for the app.
export const startPairing = (address: string, device?: string) =>
  pairing.startPairing(createServiceClient(), address, device)
export const answerPairing = (memberId: string, code: string, answer: pairing.PairingAnswer) =>
  pairing.answerPairing(createServiceClient(), memberId, code, answer)
export const collectPairing = (secret: string) => pairing.collectPairing(createServiceClient(), secret)
export const renewSession = (refreshToken: string) => pairing.renewSession(createServiceClient(), refreshToken)
export const endSession = (accessToken: string) => pairing.endSession(createServiceClient(), accessToken)
