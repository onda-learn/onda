// A soft rising two-note bell for a right answer. Made in the browser, so there is no audio file to load.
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

// Each note is a soft sine that rings out, with a faint octave above it that gives it the sound of a small bell.
const NOTES = [
  { hz: 587.33, at: 0, seconds: 0.7, peak: 0.16 },
  { hz: 1174.66, at: 0, seconds: 0.35, peak: 0.025 },
  { hz: 880, at: 0.18, seconds: 1.2, peak: 0.16 },
  { hz: 1760, at: 0.18, seconds: 0.6, peak: 0.025 },
]

export function playCorrect() {
  if (context?.state !== 'running') return
  for (const { hz, at, seconds, peak } of NOTES) {
    const start = context.currentTime + at
    const note = context.createOscillator()
    const volume = context.createGain()
    note.type = 'sine'
    note.frequency.value = hz
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(peak, start + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.001, start + seconds)
    note.connect(volume).connect(context.destination)
    note.start(start)
    note.stop(start + seconds)
  }
}
