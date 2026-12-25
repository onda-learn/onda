// One burst of paper for a right answer. Decorative, never takes a tap, and absent under reduced motion.
// The pieces are fixed numbers, so the server and the browser draw the same ones.
const COLOURS = ['bg-primary', 'bg-progress', 'bg-focus', 'bg-selected-line']
const PIECES = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  drift: ((i * 53) % 90) - 45,
  turn: 240 + ((i * 97) % 480),
  delay: ((i * 29) % 25) / 100,
  colour: COLOURS[i % COLOURS.length],
}))

export function Confetti() {
  return (
    <div
      aria-hidden
      data-confetti
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden motion-reduce:hidden"
    >
      {PIECES.map((p) => (
        <span
          key={p.left}
          className={`absolute -top-4 h-3 w-2 animate-confetti rounded-[2px] ${p.colour}`}
          style={
            {
              left: `${p.left}%`,
              animationDelay: `${p.delay}s`,
              '--drift': `${p.drift}px`,
              '--turn': `${p.turn}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
