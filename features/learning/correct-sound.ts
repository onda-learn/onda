// Three rising marimba notes for a right answer. Made in the browser, so there is no audio file to load.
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

// Three warm wooden notes going up, G4 C5 E5, like a marimba. The last one rings longest.
const NOTES = [
  { hz: 392, at: 0, seconds: 0.7, peak: 0.16 },
  { hz: 523.25, at: 0.13, seconds: 0.8, peak: 0.16 },
  { hz: 659.26, at: 0.26, seconds: 1.4, peak: 0.17 },
]
// A struck bar sounds its own note and, much shorter, the octave and the double octave. Those give the knock of wood.
const PARTIALS = [
  { times: 1, length: 1, level: 1 },
  { times: 2, length: 0.4, level: 0.1 },
  { times: 4, length: 0.18, level: 0.22 },
]

export function playCorrect() {
  if (context?.state !== 'running') return
  for (const { hz, at, seconds, peak } of NOTES) {
    const start = context.currentTime + at
    for (const { times, length, level } of PARTIALS) {
      const end = start + seconds * length
      const tone = context.createOscillator()
      const volume = context.createGain()
      tone.frequency.value = hz * times
      volume.gain.setValueAtTime(0, start)
      volume.gain.linearRampToValueAtTime(peak * level, start + 0.005)
      volume.gain.exponentialRampToValueAtTime(0.001, end)
      tone.connect(volume).connect(context.destination)
      tone.start(start)
      tone.stop(end)
    }
  }
}

// A crowd cheering a win, for a finished course. Recorded by FoolBoyMedia, CC0: https://freesound.org/s/397434/
let cheer: Promise<AudioBuffer> | undefined

// Call it in the tap, like `readySound`. It loads the recording while the server answers.
export function readyCheer() {
  readySound()
  const ready = context
  if (!ready) return
  cheer ??= fetch('/sounds/crowd-cheer.mp3')
    .then((response) => {
      if (!response.ok) throw new Error(`cheer ${response.status}`)
      return response.arrayBuffer()
    })
    .then((bytes) => ready.decodeAudioData(bytes))
  // A failed load tries again at the next tap.
  cheer.catch(() => {
    cheer = undefined
  })
}

export async function playCheer() {
  try {
    const buffer = await cheer
    if (!buffer || context?.state !== 'running') return
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    source.start()
  } catch {
    // The recording did not load.
  }
}
