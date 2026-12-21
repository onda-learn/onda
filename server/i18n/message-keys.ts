type Messages = { [key: string]: string | Messages }

function flatten(tree: Messages, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${prefix}${k}`] : flatten(v, `${prefix}${k}.`),
  )
}

// Names every key that exists in one locale file and not in the other.
export function diffMessageKeys(en: Messages, vi: Messages): string[] {
  const inEn = new Set(flatten(en))
  const inVi = new Set(flatten(vi))
  return [
    ...[...inEn].filter((k) => !inVi.has(k)).map((k) => `${k} is missing in vi`),
    ...[...inVi].filter((k) => !inEn.has(k)).map((k) => `${k} is missing in en`),
  ]
}
