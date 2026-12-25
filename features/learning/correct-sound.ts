// A short rising two-note chime for a right answer. Made in the browser, so there is no audio file to load.
// A phone lets a page make sound only from a tap: call `readySound` in the tap on Check, and `playCorrect` once the
// server has scored the answer. Sound is a bonus: any failure is silent.
let context: AudioContext | undefined

export function readySound() {
  try {
    context ??= new AudioContext()
    context.resume().catch(() => {})
  } catch {
    // No Web Audio here.
  }
}

const NOTES = [
  { hz: 659.25, at: 0, seconds: 0.15 },
  { hz: 987.77, at: 0.11, seconds: 0.35 },
]

export function playCorrect() {
  if (context?.state !== 'running') return
  for (const { hz, at, seconds } of NOTES) {
    const start = context.currentTime + at
    const note = context.createOscillator()
    const volume = context.createGain()
    note.type = 'triangle'
    note.frequency.value = hz
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(0.18, start + 0.015)
    volume.gain.exponentialRampToValueAtTime(0.001, start + seconds)
    note.connect(volume).connect(context.destination)
    note.start(start)
    note.stop(start + seconds)
  }
}
