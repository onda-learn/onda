// Three rising marimba notes for a right answer, made in the browser. A voice's soft "ohh" for a wrong one, and a crowd
// for a finished course, are recordings.
// A phone lets a page make sound only from a tap: call `readyAnswer` in the tap on Check, and `playCorrect` or
// `playWrong` once the server has scored the answer. Sound is a bonus: any failure is silent.
let context: AudioContext | undefined

function readySound() {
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

// A recording. Call `ready` in the tap: it loads the file while the server answers.
function recording(url: string) {
  let sound: Promise<AudioBuffer> | undefined
  return {
    ready() {
      readySound()
      const ready = context
      if (!ready) return
      sound ??= fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error(`${url} ${response.status}`)
          return response.arrayBuffer()
        })
        .then((bytes) => ready.decodeAudioData(bytes))
      // A failed load tries again at the next tap.
      sound.catch(() => {
        sound = undefined
      })
    },
    async play() {
      try {
        const buffer = await sound
        if (!buffer || context?.state !== 'running') return
        const source = context.createBufferSource()
        source.buffer = buffer
        source.connect(context.destination)
        source.start()
      } catch {
        // The recording did not load.
      }
    },
  }
}

// A soft "ohh" in a synthetic voice, made with VieNeu-TTS v3 Turbo (Apache-2.0) and a new pitch line.
export const { ready: readyAnswer, play: playWrong } = recording('/sounds/wrong-ohh.mp3')

// A crowd cheering a win, for a finished course. Recorded by FoolBoyMedia, CC0: https://freesound.org/s/397434/
export const { ready: readyCheer, play: playCheer } = recording('/sounds/crowd-cheer.mp3')
