// The filenames under public/avatars/ and the values `members.avatar` accepts.
export const avatarIds = ['octopus', 'turtle', 'seal', 'puffer', 'shark', 'jelly', 'penguin', 'otter'] as const
export type AvatarId = (typeof avatarIds)[number]

export const initialOf = (displayName: string) => [...displayName.trim()][0]?.toUpperCase() ?? ''
