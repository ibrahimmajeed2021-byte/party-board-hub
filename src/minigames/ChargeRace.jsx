import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const DURATION_MS = 8000
const TARGET_TAPS = 36

function cpuTapRatePerSec(difficulty) {
  if (difficulty === 'easy') return 2.5 + Math.random() * 0.9
  if (difficulty === 'hard') return 4.6 + Math.random() * 1.1
  return 3.5 + Math.random() * 1.0
}

export default function ChargeRace({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const isSingleOrNoHuman = humans.length <= 1
  const [humanIdx, setHumanIdx] = useState(0)
  const [phase, setPhase] = useState(
    isSingleOrNoHuman ? 'running' : 'ready',
  ) // ready | running | done
  const [timeLeftMs, setTimeLeftMs] = useState(DURATION_MS)
  const [progress, setProgress] = useState(() =>
    Object.fromEntries(players.map((p) => [p.id, 0])),
  )

  const progressRef = useRef(progress)
  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  const finishedRef = useRef(false)
  const cpuRatesRef = useRef(
    Object.fromEntries(
      players
        .filter((p) => p.type === 'cpu')
        .map((p) => [p.id, cpuTapRatePerSec(p.difficulty)]),
    ),
  )

  const activeHuman = humans[humanIdx]

  const submitAll = useCallback(
    (finalProgress) => {
      if (finishedRef.current) return
      finishedRef.current = true
      const ranked = players
        .map((p) => {
          const pct = Math.min(100, Math.round(finalProgress[p.id] || 0))
          return {
            playerId: p.id,
            scoreValue: finalProgress[p.id] || 0,
            scoreLabel: `${pct}%`,
          }
        })
        .sort((a, b) => b.scoreValue - a.scoreValue)
      onFinish(ranked)
    },
    [players, onFinish],
  )

  // Countdown + CPU simulation loop
  useEffect(() => {
    if (phase !== 'running') return undefined

    const start = performance.now()
    const tickMs = 80
    const interval = setInterval(() => {
      const elapsed = performance.now() - start
      const remaining = Math.max(0, DURATION_MS - elapsed)
      setTimeLeftMs(remaining)

      // Advance CPUs during the first (or only) sprint
      if (isSingleOrNoHuman || humanIdx === 0) {
        setProgress((prev) => {
          const next = { ...prev }
          let anyoneFinished = false

          for (const p of players) {
            if (p.type === 'cpu') {
              const rate = cpuRatesRef.current[p.id] || 3.8
              const deltaPct = ((rate * (tickMs / 1000)) / TARGET_TAPS) * 100
              next[p.id] = Math.min(100, (next[p.id] || 0) + deltaPct)
              if (next[p.id] >= 100) anyoneFinished = true
            } else if ((next[p.id] || 0) >= 100) {
              anyoneFinished = true
            }
          }

          if (isSingleOrNoHuman && anyoneFinished) {
            clearInterval(interval)
            setTimeout(() => submitAll(next), 350)
          }
          return next
        })
      }

      if (remaining <= 0) {
        clearInterval(interval)
        if (isSingleOrNoHuman || humanIdx + 1 >= humans.length) {
          setPhase('done')
          setTimeout(() => submitAll(progressRef.current), 350)
        } else {
          setHumanIdx((i) => i + 1)
          setTimeLeftMs(DURATION_MS)
          setPhase('ready')
        }
      }
    }, tickMs)

    return () => clearInterval(interval)
  }, [phase, isSingleOrNoHuman, humanIdx, humans.length, players, submitAll])

  const handleChargeTap = useCallback(() => {
    if (phase === 'ready') {
      setPhase('running')
      return
    }
    if (phase !== 'running' || !activeHuman) return

    setProgress((prev) => {
      const current = prev[activeHuman.id] || 0
      const nextVal = Math.min(100, current + 100 / TARGET_TAPS)
      const next = { ...prev, [activeHuman.id]: nextVal }

      if (nextVal >= 100) {
        if (isSingleOrNoHuman || humanIdx + 1 >= humans.length) {
          setPhase('done')
          setTimeout(() => submitAll(next), 300)
        } else {
          setHumanIdx((i) => i + 1)
          setTimeLeftMs(DURATION_MS)
          setPhase('ready')
        }
      }
      return next
    })
  }, [phase, activeHuman, isSingleOrNoHuman, humanIdx, humans.length, submitAll])

  useEffect(() => {
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        handleChargeTap()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleChargeTap])

  const secondsStr = (timeLeftMs / 1000).toFixed(1)

  return (
    <div className="mg-stage">
      <div className="charge-header">
        {activeHuman ? (
          <div className="mg-turn-banner">
            <span
              className="player-dot"
              style={{ backgroundColor: activeHuman.color }}
            />
            <span>{activeHuman.name}</span>
          </div>
        ) : (
          <span className="mg-instruction">CPU Sprint in progress...</span>
        )}
        <span className="charge-timer tabular">{secondsStr}s</span>
      </div>

      <div className="charge-lanes">
        {players.map((p) => {
          const pct = Math.min(100, Math.round(progress[p.id] || 0))
          return (
            <div key={p.id} className="charge-lane">
              <div className="charge-lane-label">
                <span className="player-dot" style={{ backgroundColor: p.color }} />
                <span>{p.name}</span>
                <span className="charge-pct tabular">{pct}%</span>
              </div>
              <div className="charge-track charge-track--3d">
                <div
                  className="charge-fill"
                  style={{ width: `${pct}%`, backgroundColor: p.color }}
                />
                <span
                  className="charge-runner-marker"
                  style={{ left: `${Math.min(97, Math.max(3, pct))}%`, backgroundColor: p.color }}
                  aria-hidden="true"
                />
              </div>
            </div>
          )
        })}
      </div>

      {activeHuman && (
        <button
          type="button"
          className="btn btn-primary charge-btn"
          disabled={phase === 'done'}
          onPointerDown={(e) => {
            e.preventDefault()
            handleChargeTap()
          }}
        >
          {phase === 'ready'
            ? `Start ${activeHuman.name}'s Sprint`
            : 'TAP / SPACE TO CHARGE'}
        </button>
      )}
    </div>
  )
}
