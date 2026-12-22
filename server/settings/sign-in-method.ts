// How members sign in, for the whole installation: `ONDA_SIGN_IN` is `password` (default) or `otp`, a code sent by email.
// Server only. A wrong value stops the request: a silent fallback would show members the wrong sign-in.
export type SignInMethod = 'password' | 'otp'

export function signInMethod(value: string | undefined = process.env.ONDA_SIGN_IN): SignInMethod {
  if (!value || value === 'password') return 'password'
  if (value === 'otp') return 'otp'
  throw new Error(`ONDA_SIGN_IN is "${value}", which is not "password" or "otp".`)
}
