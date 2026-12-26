const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

// The search narrows what the page holds: a part of the title, any case, accents ignored.
export function filterByTitle<T extends { title: string }>(items: T[], query: string): T[] {
  const q = fold(query.trim())
  // react-doctor-disable-next-line react-doctor/js-set-map-lookups -- this is a search inside a string
  return q ? items.filter((i) => fold(i.title).includes(q)) : items
}
