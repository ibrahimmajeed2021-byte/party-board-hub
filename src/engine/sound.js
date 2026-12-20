const STORAGE_KEY = 'pbh_sound_muted'

let audioCtx = null
let muted = loadInitialMute()

function loadInitialMute() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function isMuted() {
  return muted
}

export function setMuted(next) {
  muted = Boolean(next)
  try {
    window.localStorage.setItem(STORAGE_KEY, String(muted))
  } catch {
    // Ignore storage failures in restricted contexts
  }
  return muted
}

export function toggleMuted() {
  return setMuted(!muted)
}

function getContext() {
  if (muted) return null
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) {
    audioCtx = new Ctx()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

function playTone({
  freq = 440,
  endFreq = null,
  duration = 0.1,
  type = 'sine',
  gain = 0.12,
  delay = 0,
}) {
  const ctx = getContext()
  if (!ctx) return

  const now = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freq, now)
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration)
  }

  amp.gain.setValueAtTime(0.0001, now)
  amp.gain.linearRampToValueAtTime(gain, now + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(amp)
  amp.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + duration + 0.015)
}

export function diceTick(step = 0) {
  playTone({
    freq: 540 + (step % 4) * 45,
    endFreq: 320,
    duration: 0.038,
    type: 'triangle',
    gain: 0.075,
  })
}

export function diceLand() {
  playTone({
    freq: 260,
    endFreq: 520,
    duration: 0.09,
    type: 'triangle',
    gain: 0.14,
  })
  playTone({
    freq: 780,
    endFreq: 980,
    duration: 0.07,
    type: 'sine',
    gain: 0.09,
    delay: 0.03,
  })
}

export function stepHop(stepIndex = 0) {
  const base = 360 + Math.min(stepIndex, 10) * 28
  playTone({
    freq: base,
    endFreq: base * 1.25,
    duration: 0.075,
    type: 'sine',
    gain: 0.09,
  })
}

export function ladderClimb() {
  const notes = [523.25, 659.25, 783.99, 1046.5]
  notes.forEach((n, idx) => {
    playTone({
      freq: n,
      duration: 0.11,
      type: 'triangle',
      gain: 0.11,
      delay: idx * 0.065,
    })
  })
}

export function snakeSlide() {
  playTone({
    freq: 520,
    endFreq: 135,
    duration: 0.34,
    type: 'sawtooth',
    gain: 0.075,
  })
  playTone({
    freq: 360,
    endFreq: 110,
    duration: 0.3,
    type: 'triangle',
    gain: 0.08,
    delay: 0.04,
  })
}

export function coinGain() {
  playTone({
    freq: 987.77,
    duration: 0.08,
    type: 'sine',
    gain: 0.11,
  })
  playTone({
    freq: 1318.51,
    duration: 0.17,
    type: 'sine',
    gain: 0.12,
    delay: 0.065,
  })
}

export function coinLose() {
  playTone({
    freq: 220,
    endFreq: 130,
    duration: 0.16,
    type: 'triangle',
    gain: 0.12,
  })
  playTone({
    freq: 165,
    endFreq: 110,
    duration: 0.16,
    type: 'sine',
    gain: 0.09,
    delay: 0.08,
  })
}

export function itemUse() {
  playTone({
    freq: 340,
    endFreq: 760,
    duration: 0.14,
    type: 'triangle',
    gain: 0.1,
  })
  playTone({
    freq: 880,
    duration: 0.12,
    type: 'sine',
    gain: 0.09,
    delay: 0.09,
  })
}

export function shopBuy() {
  playTone({
    freq: 659.25,
    duration: 0.075,
    type: 'triangle',
    gain: 0.11,
  })
  playTone({
    freq: 880,
    duration: 0.085,
    type: 'triangle',
    gain: 0.11,
    delay: 0.06,
  })
  playTone({
    freq: 1174.66,
    duration: 0.15,
    type: 'sine',
    gain: 0.12,
    delay: 0.12,
  })
}

export function specialSpace() {
  const chord = [440, 554.37, 659.25]
  chord.forEach((n, idx) => {
    playTone({
      freq: n,
      duration: 0.24,
      type: 'triangle',
      gain: 0.075,
      delay: idx * 0.035,
    })
  })
}
