import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

function simulateCpuReaction(difficulty) {
  if (difficulty === 'easy') {
    if (Math.random() < 0.14) return { dq: true, ms: Infinity }
    return { dq: false, ms: Math.round(410 + Math.random() * 290) }
  }
  if (difficulty === 'hard') {
    return { dq: false, ms: Math.round(180 + Math.random() * 115) }
  }
  if (Math.random() < 0.05) return { dq: true, ms: Infinity }
  return { dq: false, ms: Math.round(270 + Math.random() * 185) }
}

export default function ReactionFlash({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const [humanIdx, setHumanIdx] = useState(0)
  const [status, setStatus] = useState(humans.length > 0 ? 'ready' : 'cpuOnly') // ready | waiting | go | recorded | cpuOnly
  const [results, setResults] = useState({})
  const [lastFeedback, setLastFeedback] = useState('')
  const [pressed, setPressed] = useState(false)
  const [cpuHits, setCpuHits] = useState([]) // [{ id, name, color, label }]

  const cpus = useMemo(() => players.filter((p) => p.type === 'cpu'), [players])
  const cpuSimRef = useRef(
    Object.fromEntries(
      players
        .filter((p) => p.type === 'cpu')
        .map((p) => [p.id, simulateCpuReaction(p.difficulty)]),
    ),
  )

  const goTimeRef = useRef(0)
  const resultsRef = useRef(results)
  useEffect(() => {
    resultsRef.current = results
  }, [results])

  const finalizeMatch = useCallback(
    (humanMap) => {
      const combined = players.map((p) => {
        if (p.type === 'human') {
          const entry = humanMap[p.id] || { dq: true, ms: Infinity }
          return {
            playerId: p.id,
            dq: entry.dq,
            ms: entry.ms,
            scoreValue: entry.dq ? -1 : 10000 - entry.ms,
            scoreLabel: entry.dq ? 'False Start' : `${entry.ms} ms`,
          }
        }
        const sim = cpuSimRef.current[p.id] || simulateCpuReaction(p.difficulty)
        return {
          playerId: p.id,
          dq: sim.dq,
          ms: sim.ms,
          scoreValue: sim.dq ? -1 : 10000 - sim.ms,
          scoreLabel: sim.dq ? 'False Start' : `${sim.ms} ms`,
        }
      })

      combined.sort((a, b) => b.scoreValue - a.scoreValue)
      onFinish(combined)
    },
    [players, onFinish],
  )

  // All-CPU auto-finish
  useEffect(() => {
    if (status !== 'cpuOnly') return undefined
    const t = setTimeout(() => finalizeMatch({}), 900)
    return () => clearTimeout(t)
  }, [status, finalizeMatch])

  // Waiting -> Go timer
  useEffect(() => {
    if (status !== 'waiting') return undefined
    const delay = 1600 + Math.random() * 2200
    const t = setTimeout(() => {
      goTimeRef.current = performance.now()
      setStatus('go')
    }, delay)
    return () => clearTimeout(t)
  }, [status])

  const activeHuman = humans[humanIdx]

  const recordAttempt = useCallback(
    (entry, message) => {
      if (!activeHuman) return
      const nextMap = { ...resultsRef.current, [activeHuman.id]: entry }
      setResults(nextMap)
      setLastFeedback(message)
      setStatus('recorded')

      setTimeout(() => {
        if (humanIdx + 1 < humans.length) {
          setHumanIdx((i) => i + 1)
          setLastFeedback('')
          setStatus('ready')
        } else {
          finalizeMatch(nextMap)
        }
      }, 950)
    },
    [activeHuman, humanIdx, humans.length, finalizeMatch],
  )

  // Reveal live CPU reaction badges right as each CPU reacts after GO!
  useEffect(() => {
    if (status !== 'go' || cpus.length === 0) return undefined
    const timers = cpus.map((cpu) => {
      const sim = cpuSimRef.current[cpu.id]
      const delay = sim?.dq ? 120 : Math.min(900, sim?.ms || 350)
      return setTimeout(() => {
        setCpuHits((prev) => {
          if (prev.some((x) => x.id === cpu.id)) return prev
          return [
            ...prev,
            {
              id: cpu.id,
              name: cpu.name,
              color: cpu.color,
              label: sim?.dq ? 'DQ' : `${sim.ms}ms`,
            },
          ]
        })
      }, delay)
    })
    return () => timers.forEach((id) => clearTimeout(id))
  }, [status, cpus])

  const handleTrigger = useCallback(() => {
    setPressed(true)
    setTimeout(() => setPressed(false), 180)
    if (status === 'ready') {
      setCpuHits([])
      setStatus('waiting')
      return
    }
    if (status === 'waiting') {
      recordAttempt({ dq: true, ms: Infinity }, 'False start! Locked out.')
      return
    }
    if (status === 'go') {
      const ms = Math.max(80, Math.round(performance.now() - goTimeRef.current))
      recordAttempt({ dq: false, ms }, `${ms} ms!`)
    }
  }, [status, recordAttempt])

  // Keyboard Space support
  useEffect(() => {
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        handleTrigger()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleTrigger])

  if (status === 'cpuOnly') {
    return (
      <div className="mg-stage">
        <p className="mg-instruction">Simulating CPU reaction times...</p>
      </div>
    )
  }

  return (
    <div className="mg-stage">
      {activeHuman && (
        <div className="mg-turn-banner">
          <span
            className="player-dot"
            style={{ backgroundColor: activeHuman.color }}
          />
          <span>
            {activeHuman.name}
            {humans.length > 1 ? ` (${humanIdx + 1}/${humans.length})` : ''}
          </span>
        </div>
      )}

      <button
        type="button"
        className={`reaction-pad reaction-pad--3d reaction-pad--${status} ${pressed ? 'is-pressed' : ''}`}
        disabled={status === 'recorded'}
        onPointerDown={(e) => {
          e.preventDefault()
          handleTrigger()
        }}
      >
        {status === 'ready' && (
          <>
            <span className="reaction-title">Tap or Press Space</span>
            <span className="reaction-sub">Start signal countdown</span>
          </>
        )}
        {status === 'waiting' && (
          <>
            <span className="reaction-title">WAIT...</span>
            <span className="reaction-sub">Do not tap until green!</span>
          </>
        )}
        {status === 'go' && (
          <>
            <span className="reaction-title">TAP NOW!</span>
            <span className="reaction-sub">GO! GO! GO!</span>
          </>
        )}
        {status === 'recorded' && (
          <>
            <span className="reaction-title">{lastFeedback}</span>
            <span className="reaction-sub">Locking in result...</span>
          </>
        )}
      </button>

      {cpuHits.length > 0 && (
        <div className="cpu-live-strip" aria-label="CPU reactions">
          {cpuHits.map((hit) => (
            <div key={hit.id} className="cpu-live-pill">
              <span
                className="player-dot"
                style={{ backgroundColor: hit.color }}
              />
              <span>{hit.name}</span>
              <strong className="tabular">{hit.label}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
