// A labelled number, smaller than the reef. The label is text, so the count never depends on the picture.
export function Figure({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-tile px-3 py-2">
      <dt className="text-label font-bold text-tile-ink">{label}</dt>
      <dd className="text-action font-extrabold">{value}</dd>
    </div>
  )
}
