// A course picks the artwork of its map and of its home card. An unknown value draws as space.
export const themes = ['islands', 'mountains', 'space'] as const
export type Theme = (typeof themes)[number]
export const toTheme = (value: string | undefined): Theme => themes.find((t) => t === value) ?? 'space'
