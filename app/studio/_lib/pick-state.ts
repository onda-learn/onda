// An unknown or missing ?state= shows the screen's first state.
export function pickState<S extends string>(states: readonly S[], raw: string | string[] | undefined): S {
  const value = Array.isArray(raw) ? raw[0] : raw
  return states.find((s) => s === value) ?? (states[0] as S)
}

export type StudioProps = {
  searchParams: Promise<{ state?: string | string[]; item?: string; day?: string | string[] }>
}
