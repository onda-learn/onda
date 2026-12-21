// The studio exists in development and tests only (E08-REQ-05.1).
export const studioEnabled = (nodeEnv: string | undefined) => nodeEnv !== 'production'
