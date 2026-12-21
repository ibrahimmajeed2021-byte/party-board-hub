import { useCallback, useEffect, useRef, useState } from 'react'
import { coinGain, coinLose, specialSpace } from '../engine/sound'
import './IslandGames.css'

function simulateCpuHoopScore(difficulty, isComboRush) {
  const base =
    { easy: 320, normal: 560, hard: 780, master: 960 }[difficulty] ?? 560
  const jitter = Math.round((Math.random() - 0.5) * 200)
  return Math.max(120, Math.round((base + jitter) * (isComboRush ? 1.2 : 1)))
}

function HoopRun({ player, variantId, pass, onDone }) {
  const isDrift = variantId === 'drift-rim'
  const isComboRush = variantId === 'combo-rush'
  const durationMs = isComboRush ? 15000 : 18000

  const [ready, setReady] = useState(!pass)
  const [timeLeftMs, setTimeLeftMs] = useState(durationMs)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [power, setPower] = useState(50)
  const [rimX, setRimX] = useState(50)
  const [ballPos, setBallPos] = useState({ x: 50, y: 172, flying: false })
  const [feedback, setFeedback] = useState(null)

  const powerRef = useRef(50)
  const rimXRef = useRef(50)
  const shotRef = useRef(null) // null | { startTime, flightMs, endX, endY, made, shotPower, resolved }
  const lastTriggerRef = useRef(0)
  const scoreRef = useRef(0)
  const streakRef = useRef(0)
  const finishedRef = useRef(false)
  const timersRef = useRef([])
  const doneRef = useRef(onDone)

  useEffect(() => {
    doneRef.current = onDone
  }, [onDone])

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) clearTimeout(id)
    timersRef.current = []
  }, [])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  // Single unified 60fps RAF loop for timer, rim drift, power meter, and ball arc
  useEffect(() => {
    if (!ready) return undefined
    let rafId = 0
    let startMs = null
    const powerSpeed = isComboRush ? 0.0044 : 0.0034
    const rimSpeed = isDrift ? 0.0028 : 0.0014
    const rimAmp = isDrift ? 26 : 14

    function frame(now) {
      if (startMs === null) startMs = now
      const elapsed = Math.max(0, now - startMs)
      const rem = Math.max(0, durationMs - elapsed)
      setTimeLeftMs(rem)

      if (rem <= 0 && !finishedRef.current) {
        finishedRef.current = true
        doneRef.current(scoreRef.current)
        return
      }

      const nextRim = 50 + Math.sin(elapsed * rimSpeed) * rimAmp
      rimXRef.current = nextRim
      setRimX(nextRim)

      const shot = shotRef.current
      if (!shot) {
        const nextPow = 50 + Math.sin(elapsed * powerSpeed) * 48
        powerRef.current = nextPow
        setPower(nextPow)
      } else if (!shot.resolved) {
        if (shot.startTime === null) shot.startTime = now
        const t = Math.max(0, Math.min(1, (now - shot.startTime) / shot.flightMs))
        const x = 50 + (shot.endX - 50) * t
        const arcLift = Math.sin(t * Math.PI) * 98
        const y = 172 + (shot.endY - 172) * t - arcLift
        setBallPos({ x, y, flying: true })

        if (t >= 1) {
          shot.resolved = true
          if (shot.made) {
            const nextStreak = streakRef.current + 1
            streakRef.current = nextStreak
            setStreak(nextStreak)
            const basePts = isDrift ? 125 : 100
            const streakBonus =
              nextStreak >= 3 ? (isComboRush ? 100 : 50) : 0
            const gained = basePts + streakBonus
            scoreRef.current += gained
            setScore(scoreRef.current)
            if (nextStreak >= 3) specialSpace()
            else coinGain()
            setFeedback({
              text:
                nextStreak >= 3
                  ? `ON FIRE ×${nextStreak}! +${gained}`
                  : `SWISH! +${gained}`,
              miss: false,
            })
          } else {
            streakRef.current = 0
            setStreak(0)
            coinLose()
            setFeedback({
              text: shot.shotPower < 58 ? 'SHORT!' : 'OVERSHOT!',
              miss: true,
            })
          }

          const resetTimer = setTimeout(() => {
            shotRef.current = null
            setBallPos({ x: 50, y: 172, flying: false })
          }, 200)
          const fbTimer = setTimeout(() => {
            setFeedback(null)
          }, 620)
          timersRef.current.push(resetTimer, fbTimer)
        }
      }

      rafId = requestAnimationFrame(frame)
    }

    rafId = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(rafId)
  }, [ready, durationMs, isComboRush, isDrift])

  const shoot = useCallback(() => {
    const now = performance.now()
    if (now - lastTriggerRef.current < 80) return
    if (!ready || shotRef.current || finishedRef.current) return
    lastTriggerRef.current = now

    const shotPower = powerRef.current
    const targetRimX = rimXRef.current
    const inPowerZone = shotPower >= 58 && shotPower <= 84
    const rimPenalty =
      Math.abs(targetRimX - 50) > 22 && (shotPower < 64 || shotPower > 79)
    const made = inPowerZone && !rimPenalty

    const endX = made ? targetRimX : targetRimX + (shotPower < 58 ? -16 : 16)
    const endY = made ? 78 : 96

    shotRef.current = {
      startTime: null,
      flightMs: 440,
      endX,
      endY,
      made,
      shotPower,
      resolved: false,
    }
    setBallPos({ x: 50, y: 168, flying: true })
  }, [ready])

  const shootRef = useRef(shoot)
  useEffect(() => {
    shootRef.current = shoot
  }, [shoot])

  // Spacebar / Enter support with fresh ref (never stale)
  useEffect(() => {
    if (!ready) return undefined
    function onKey(e) {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault()
        shootRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready])

  if (!ready) {
    return (
      <button
        type="button"
        className="btn btn-primary btn-full"
        onClick={() => setReady(true)}
      >
        Pass to {player.name} · Start Cosmic Hoop
      </button>
    )
  }

  return (
    <div className="ch-shell">
      <div className="rp-hud tabular">
        <span>{player.name}</span>
        <span className="rp-badge">{score} pts</span>
        {streak >= 2 && (
          <span className="rp-badge rp-badge--combo">Streak ×{streak}</span>
        )}
        <span>{(timeLeftMs / 1000).toFixed(1)}s</span>
      </div>

      <div
        className="ch-arena"
        role="button"
        tabIndex={0}
        aria-label="Cosmic Hoop starfield court — tap to shoot"
        onPointerDown={(e) => {
          e.preventDefault()
          shoot()
        }}
        onClick={() => shoot()}
      >
        <div className="ch-backboard" style={{ left: `${rimX}%` }}>
          <div className="ch-target-box" />
        </div>
        <div className="ch-net" style={{ left: `${rimX}%` }} />
        <div className="ch-rim" style={{ left: `${rimX}%` }} />

        <div
          className="ch-ball"
          style={{
            left: `${ballPos.x}%`,
            top: `${ballPos.y}px`,
          }}
        />

        {feedback && (
          <div className={`ch-feedback ${feedback.miss ? 'is-miss' : ''}`}>
            {feedback.text}
          </div>
        )}
      </div>

      <div className="ch-meter-wrap">
        <div className="ch-meter-track">
          <div
            className="ch-sweet-zone"
            style={{ left: '58%', width: '26%' }}
          />
          <div className="ch-needle" style={{ left: `${power}%` }} />
        </div>
        <button
          type="button"
          className="btn btn-primary btn-full ch-shoot-btn"
          disabled={ballPos.flying}
          onPointerDown={(e) => {
            e.preventDefault()
            shoot()
          }}
          onClick={() => shoot()}
        >
          SHOOT! (Tap or Space in Green Zone)
        </button>
      </div>
    </div>
  )
}

export default function CosmicHoop({ players, variant, onFinish }) {
  const variantId =
    typeof variant === 'string' ? variant : variant?.id || 'standard'
  const isComboRush = variantId === 'combo-rush'
  const humans = players.filter((p) => p.type === 'human')
  const [rows, setRows] = useState([])

  useEffect(() => {
    if (humans.length > 0) return undefined
    const t = setTimeout(() => {
      const results = players
        .map((p) => {
          const score = simulateCpuHoopScore(p.difficulty, isComboRush)
          return { playerId: p.id, score, scoreLabel: `${score} pts` }
        })
        .sort((a, b) => b.score - a.score)
      onFinish(results)
    }, 650)
    return () => clearTimeout(t)
  }, [humans.length, isComboRush, onFinish, players])

  const currentHuman = humans[rows.length]
  if (!currentHuman) {
    return <p className="modal-desc">Resolving CPU Cosmic Hoop scores…</p>
  }

  function handleHumanDone(score) {
    const nextRows = [
      ...rows,
      { playerId: currentHuman.id, score, scoreLabel: `${score} pts` },
    ]
    if (nextRows.length < humans.length) {
      setRows(nextRows)
      return
    }
    const cpuRows = players
      .filter((p) => p.type === 'cpu')
      .map((p) => {
        const s = simulateCpuHoopScore(p.difficulty, isComboRush)
        return { playerId: p.id, score: s, scoreLabel: `${s} pts` }
      })
    onFinish([...nextRows, ...cpuRows].sort((a, b) => b.score - a.score))
  }

  return (
    <HoopRun
      key={`${currentHuman.id}_${variantId}`}
      player={currentHuman}
      variantId={variantId}
      pass={rows.length > 0}
      onDone={handleHumanDone}
    />
  )
}
