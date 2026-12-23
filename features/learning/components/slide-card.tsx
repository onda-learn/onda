import type { Slide } from '@/server/lessons/lesson-content'

// One slide in its layout. Every value is a React text node, never HTML or Markdown (E11-REQ-3).
// The picture of a slide comes from `imageUrl`; without it no image is drawn.
export function SlideCard({ slide, imageUrl }: { slide: Slide; imageUrl?: string }) {
  const picture = imageUrl && slide.image && (
    <figure className="overflow-hidden rounded-lg bg-tile">
      {/* A signed storage URL: next/image would need the host listed. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageUrl} alt={slide.image.alt} className="max-h-64 w-full object-contain" />
      {slide.layout === 'image' && slide.caption && (
        <figcaption className="px-3 py-2 text-sm text-muted">{slide.caption}</figcaption>
      )}
    </figure>
  )
  const title = (text: string | undefined) => text && <h2 className="text-lg font-bold">{text}</h2>

  switch (slide.layout) {
    case 'title':
      return (
        <div className="flex flex-1 flex-col justify-center gap-3 text-center">
          <h2 className="text-xl font-extrabold">{slide.title}</h2>
          {slide.subtitle && <p className="text-base text-muted">{slide.subtitle}</p>}
          {picture}
        </div>
      )
    case 'points':
      return (
        <div className="flex flex-col gap-3">
          {picture}
          {title(slide.title)}
          <ul className="flex flex-col gap-2">
            {slide.points.map((point, i) => (
              // react-doctor-disable-next-line react-doctor/no-array-index-as-key -- the slide is fixed text that never reorders, and two lines may be equal
              <li key={i} className="flex gap-2.5 text-base">
                <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-primary" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )
    case 'image':
      return (
        <div className="flex flex-col gap-3">
          {title(slide.title)}
          {picture}
        </div>
      )
    case 'quote':
      return (
        <figure className="flex flex-1 flex-col justify-center gap-3">
          {picture}
          <blockquote className="border-l-4 border-primary pl-3.5 text-lg font-semibold">{slide.quote}</blockquote>
          {slide.attribution && (
            <figcaption className="pl-[1.125rem] text-sm text-muted">{slide.attribution}</figcaption>
          )}
        </figure>
      )
    case 'comparison':
      return (
        <div className="flex flex-col gap-3">
          {picture}
          {title(slide.title)}
          <div className="grid gap-3 wide:grid-cols-2">
            {Object.entries({ left: slide.left, right: slide.right }).map(([place, side]) => (
              <section key={place} className="rounded-lg bg-tile p-3.5">
                <h3 className="mb-2 text-base font-bold">{side.label}</h3>
                <ul className="flex flex-col gap-1.5">
                  {side.points.map((point, j) => (
                    // react-doctor-disable-next-line react-doctor/no-array-index-as-key -- the slide is fixed text that never reorders, and two lines may be equal
                    <li key={j} className="text-base">
                      {point}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )
    case 'steps':
      return (
        <div className="flex flex-col gap-3">
          {picture}
          {title(slide.title)}
          <ol className="flex flex-col gap-2.5">
            {slide.steps.map((step, i) => (
              // react-doctor-disable-next-line react-doctor/no-array-index-as-key -- the slide is fixed text that never reorders, and two lines may be equal
              <li key={i} className="flex gap-3 text-base">
                <span
                  aria-hidden
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-selected text-sm font-bold text-primary"
                >
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )
  }
}
