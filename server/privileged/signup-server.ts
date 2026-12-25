import 'server-only'
import { createServiceClient } from '@/server/privileged/service-client'
import { releaseClaim, signUp, signUpOpen } from '@/server/privileged/signup'
import type { SignInMethod } from '@/server/settings/sign-in-method'

// Binds the service client for the app. Tests call signup.ts with their own.
export const isSignUpOpen = () => signUpOpen(createServiceClient())
export const signUpByEmail = (input: { email: string; method: SignInMethod }) => signUp(createServiceClient(), input)
export const releaseSignUp = (email: string) => releaseClaim(createServiceClient(), email)
