// Efek suara ceria menggunakan Web Audio API (tanpa perlu file MP3 eksternal)
let audioCtx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (AudioCtx) audioCtx = new AudioCtx()
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', delay = 0, volume = 0.16) {
  const ctx = getCtx()
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, ctx.currentTime + delay)
  gain.gain.setValueAtTime(volume, ctx.currentTime + delay)
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(ctx.currentTime + delay)
  osc.stop(ctx.currentTime + delay + duration)
}

export function playClick(muted: boolean) {
  if (muted) return
  playTone(520, 0.06, 'triangle', 0, 0.08)
}

export function playCorrect(muted: boolean) {
  if (muted) return
  playTone(523.25, 0.12, 'triangle', 0, 0.16) // C5
  playTone(659.25, 0.12, 'triangle', 0.09, 0.16) // E5
  playTone(783.99, 0.22, 'triangle', 0.18, 0.18) // G5
}

export function playWrong(muted: boolean) {
  if (muted) return
  playTone(260, 0.15, 'sawtooth', 0, 0.08)
  playTone(200, 0.22, 'sawtooth', 0.12, 0.08)
}

export function playLevelUp(muted: boolean) {
  if (muted) return
  const notes = [523.25, 659.25, 783.99, 1046.5]
  notes.forEach((n, idx) => {
    playTone(n, 0.2, 'triangle', idx * 0.1, 0.18)
  })
}

export function speakText(text: string, muted: boolean) {
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'id-ID'
    utter.rate = 0.95
    utter.pitch = 1.1
    window.speechSynthesis.speak(utter)
  } catch {
    // Abaikan jika browser tidak mendukung TTS
  }
}

