import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, diceLand } from '../engine/sound'

const RING_SPECS = [
  { id: 0, r: 84, speed: 155, dir: 1, label: 'Outer Ring' },
  { id: 1, r: 60, speed: 215, dir: -1, label: 'Middle Ring' },
  { id: 2, r: 38, speed: 280, dir: 1, label: 'Core Ring' },
]

function angularErrorToTop(deg) {
  const norm = ((deg % 360) + 360) % 360
  return Math.min(norm, 360 - norm)
}

function simulateCpuScore(difficulty) {
  if (difficulty === 'hard') return Math.round(255 + Math.random() * 40)
  if (difficulty === 'easy') return Math.round(145 + Math.random() * 85)
  return Math.round(205 + Math.random() * 65)
}

export default function SafeVault({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const cpus = useMemo(() => players.filter((p) => p.type === 'cpu'), [players])

  const [humanIdx, setHumanIdx] = useState(0)
  const [activeRing, setActiveRing] = useState(0) // 0, 1, 2
  const [angles, setAngles] = useState([45, 210, 130])
  const [ringScores, setRingScores] = useState([])
  const [lastPop, setLastPop] = useState(null)
  const [liveCpuScores, setLiveCpuScores] = useState(() =>
    Object.fromEntries(cpus.map((c) => [c.id, 0])),
  )

  const anglesRef = useRef([45, 210, 130])
  const activeRingRef = useRef(0)
  const humanResultsRef = useRef({})
  const finishedRef = useRef(false)

  useEffect(() => {
    activeRingRef.current = activeRing
  }, [activeRing])

  // Continuous 60fps ring rotation for unlocked rings
  useEffect(() => {
    if (humans.length === 0) return undefined
    let rafId = 0
    let last = performance.now()
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const cur = activeRingRef.current
      const next = [...anglesRef.current]
      for (let i = cur; i < RING_SPECS.length; i += 1) {
        const spec = RING_SPECS[i]
        next[i] = (next[i] + spec.speed * spec.dir * dt + 360) % 360
      }
      anglesRef.current = next
      setAngles(next)
      rafId = requestAnimationFrame(frame)
    }
    rafId = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(rafId)
  }, [humans.length])

  // Live CPU vault ticker
  useEffect(() => {
    if (cpus.length === 0) return undefined
    const interval = setInterval(() => {
      setLiveCpuScores((prev) => {
        const next = { ...prev }
        for (const c of cpus) {
          const cur = next[c.id] || 0
          if (cur < 260) {
            const step = c.difficulty === 'hard' ? 42 : c.difficulty === 'easy' ? 24 : 34
            next[c.id] = Math.min(280, cur + Math.round(Math.random() * step))
          }
        }
        return next
      })
    }, 550)
    return () => clearInterval(interval)
  }, [cpus])

  const finalizeGame = useCallback(
    (humanMap) => {
      if (finishedRef.current) return
      finishedRef.current = true
      const rows = players.map((p) => {
        if (p.type === 'human' && humanMap[p.id] !== undefined) {
          const sc = humanMap[p.id]
          return { playerId: p.id, score: sc, detail: `${sc} / 300 pts` }
        }
        const sim = simulateCpuScore(p.difficulty)
        return { playerId: p.id, score: sim, detail: `${sim} / 300 pts` }
      })
      rows.sort((a, b) => b.score - a.score)
      onFinish(rows)
    },
    [onFinish, players],
  )

  useEffect(() => {
    if (humans.length > 0) return undefined
    const t = setTimeout(() => finalizeGame({}), 1300)
    return () => clearTimeout(t)
  }, [humans.length, finalizeGame])

  const activeHuman = humans[humanIdx]

  const handleLockRing = useCallback(() => {
    if (!activeHuman || finishedRef.current) return
    const idx = activeRingRef.current
    if (idx >= RING_SPECS.length) return

    const err = angularErrorToTop(anglesRef.current[idx])
    const pts = Math.max(0, Math.round(100 - (err / 90) * 100))
    if (pts >= 85) {
      coinGain()
      setLastPop(`CRISP! +${pts}`)
    } else {
      diceLand()
      setLastPop(`+${pts} pts`)
    }

    const nextScores = [...ringScores, pts]
    setRingScores(nextScores)

    if (idx + 1 >= RING_SPECS.length) {
      const total = nextScores.reduce((s, v) => s + v, 0)
      const nextMap = { ...humanResultsRef.current, [activeHuman.id]: total }
      humanResultsRef.current = nextMap
      setActiveRing(RING_SPECS.length)

      setTimeout(() => {
        if (humanIdx + 1 < humans.length) {
          setHumanIdx(humanIdx + 1)
          setActiveRing(0)
          setRingScores([])
          setLastPop(null)
          anglesRef.current = [45, 210, 130]
        } else {
          finalizeGame(nextMap)
        }
      }, 650)
    } else {
      setActiveRing(idx + 1)
    }
  }, [activeHuman, finalizeGame, humanIdx, humans.length, ringScores])

  useEffect(() => {
    if (!activeHuman) return undefined
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        handleLockRing()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeHuman, handleLockRing])

  if (!activeHuman) {
    return (
      <div className="mg-stage">
        <p className="mg-prompt">CPUs are cracking the vault…</p>
      </div>
    )
  }

  return (
    <div className="mg-stage">
      <div className="mg-hud-row">
        <span className="mg-turn-badge">
          <span
            className="player-dot"
            style={{ backgroundColor: activeHuman.color }}
          />
          {activeHuman.name}
        </span>
        <span className="mg-variant-badge tabular">
          Ring {Math.min(activeRing + 1, 3)} / 3 · Total{' '}
          {ringScores.reduce((s, v) => s + v, 0)}
        </span>
      </div>

      <p className="mg-prompt">
        Tap or press <strong>SPACE</strong> when the gold notch hits the top marker!
      </p>

      <div
        className="vault-stage"
        onPointerDown={(e) => {
          e.preventDefault()
          handleLockRing()
        }}
      >
        <svg viewBox="0 0 220 220" className="vault-svg">
          {/* Top gold target marker */}
          <polygon points="110,6 102,20 118,20" fill="#F5B82E" />
          <line
            x1="110"
            y1="18"
            x2="110"
            y2="78"
            stroke="rgba(245,184,46,0.35)"
            strokeWidth="2"
            strokeDasharray="3 3"
          />

          {RING_SPECS.map((spec, idx) => {
            const isLocked = idx < activeRing
            const isCurrent = idx === activeRing
            const angle = angles[idx]
            return (
              <g key={spec.id} transform={`rotate(${angle}, 110, 110)`}>
                <circle
                  cx="110"
                  cy="110"
                  r={spec.r}
                  fill="none"
                  stroke={
                    isLocked
                      ? '#3ECF8E'
                      : isCurrent
                        ? '#F5B82E'
                        : 'rgba(255,255,255,0.16)'
                  }
                  strokeWidth={isCurrent ? '10' : '8'}
                />
                {/* Moving notch */}
                <rect
                  x="105"
                  y={110 - spec.r - 6}
                  width="10"
                  height="14"
                  rx="3"
                  fill={isLocked ? '#3ECF8E' : '#FFE28A'}
                  stroke="#111318"
                  strokeWidth="1.5"
                />
              </g>
            )
          })}

          <circle
            cx="110"
            cy="110"
            r="20"
            fill="#191C24"
            stroke="#F5B82E"
            strokeWidth="2"
          />
          <text
            x="110"
            y="114"
            fill="#F5B82E"
            fontSize="11"
            fontWeight="800"
            textAnchor="middle"
          >
            LOCK
          </text>
        </svg>

        {lastPop && <span className="vault-pop tabular">{lastPop}</span>}
      </div>

      {cpus.length > 0 && (
        <div className="mg-cpu-ticker">
          {cpus.map((c) => (
            <span key={c.id} className="mg-cpu-chip tabular">
              <span className="player-dot" style={{ backgroundColor: c.color }} />
              {c.name}: {liveCpuScores[c.id] || 0} pts
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
