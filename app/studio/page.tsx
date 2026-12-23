import { screens } from './screens'

export default function StudioHub() {
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-xl font-bold">Studio</h1>
      <p className="mt-1 text-muted">Whole-screen mocks with fixed data. Dev only.</p>
      <ul className="mt-6 flex flex-col gap-6">
        {screens.map((s) => (
          <li key={s.slug}>
            <h2 className="font-bold">{s.title}</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {s.states.map((state) => (
                <li key={state}>
                  <a
                    href={`/studio/${s.slug}?state=${state}`}
                    className="inline-flex min-h-11 items-center rounded-full border-2 border-line px-4 text-sm font-semibold"
                  >
                    {state}
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </main>
  )
}
