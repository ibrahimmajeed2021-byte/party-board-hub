import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, diceTick } from '../engine/sound'

const ARTWORKS = [
  { id: 'crown', name: 'Golden Crown' },
  { id: 'rocket', name: 'Star Rocket' },
  { id: 'crest', name: 'Star Crest' },
  { id: 'compass', name: 'Compass Rose' },
  { id: 'trophy', name: 'Trophy Cup' },
]

const MAX_TIME_MS = 22000

function ArtworkSlice({ artworkId, row, col }) {
  const vb = `${col * 100} ${row * 100} 100 100`
  return (
    <svg viewBox={vb} className="pic-slice-svg" aria-hidden="true">
      {/* Subtle obsidian background + orientation guides */}
      <rect x="0" y="0" width="300" height="300" fill="#161922" />
      <circle cx="150" cy="150" r="126" fill="none" stroke="rgba(245,184,46,0.16)" strokeWidth="4" />
      <path d="M150 18v264M18 150h264" stroke="rgba(255,255,255,0.06)" strokeWidth="3" />

      {artworkId === 'crown' && (
        <g>
          <path
            d="M46 218 L66 96 L116 146 L150 64 L184 146 L234 96 L254 218 Z"
            fill="#F5B82E"
            stroke="#FFF2B2"
            strokeWidth="7"
            strokeLinejoin="round"
          />
          <rect x="46" y="218" width="208" height="28" rx="8" fill="#D99B16" stroke="#FFF2B2" strokeWidth="5" />
          <circle cx="150" cy="176" r="18" fill="#F26457" stroke="#111318" strokeWidth="5" />
          <circle cx="96" cy="186" r="13" fill="#3ECF8E" stroke="#111318" strokeWidth="4" />
          <circle cx="204" cy="186" r="13" fill="#4BA3E3" stroke="#111318" strokeWidth="4" />
          <circle cx="150" cy="52" r="12" fill="#FFF2B2" />
        </g>
      )}

      {artworkId === 'rocket' && (
        <g>
          <path
            d="M150 34 C192 74 202 138 196 206 L104 206 C98 138 108 74 150 34 Z"
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeWidth="6"
          />
          <path d="M150 34 C172 56 184 82 190 104 L110 104 C116 82 128 56 150 34 Z" fill="#F26457" />
          <path d="M104 166 L54 222 L106 208 Z" fill="#F5B82E" stroke="#111318" strokeWidth="4" />
          <path d="M196 166 L246 222 L194 208 Z" fill="#F5B82E" stroke="#111318" strokeWidth="4" />
          <circle cx="150" cy="144" r="28" fill="#4BA3E3" stroke="#111318" strokeWidth="7" />
          <circle cx="142" cy="136" r="8" fill="#BAE6FD" />
          <path d="M122 212 L150 274 L178 212 Z" fill="#3ECF8E" />
          <path d="M134 212 L150 254 L166 212 Z" fill="#F5B82E" />
        </g>
      )}

      {artworkId === 'crest' && (
        <g>
          <polygon
            points="150,26 178,108 264,108 194,158 220,242 150,192 80,242 106,158 36,108 122,108"
            fill="#F5B82E"
            stroke="#FFF2B2"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <circle cx="150" cy="148" r="46" fill="#191C24" stroke="#3ECF8E" strokeWidth="8" />
          <polygon points="150,114 162,148 150,182 138,148" fill="#3ECF8E" />
          <polygon points="116,148 150,136 184,148 150,160" fill="#4BA3E3" />
        </g>
      )}

      {artworkId === 'compass' && (
        <g>
          <circle cx="150" cy="150" r="108" fill="none" stroke="#4BA3E3" strokeWidth="10" />
          <circle cx="150" cy="150" r="76" fill="#191C24" stroke="#F5B82E" strokeWidth="6" />
          <polygon points="150,32 174,150 150,126 126,150" fill="#F26457" />
          <polygon points="150,268 174,150 150,174 126,150" fill="#E2E8F0" />
          <polygon points="32,150 150,126 126,150 150,174" fill="#3ECF8E" />
          <polygon points="268,150 150,126 174,150 150,174" fill="#F5B82E" />
          <circle cx="150" cy="150" r="18" fill="#F5B82E" stroke="#111318" strokeWidth="5" />
        </g>
      )}

      {artworkId === 'trophy' && (
        <g>
          <path
            d="M84 54 H216 V126 C216 168 186 196 150 196 C114 196 84 168 84 126 Z"
            fill="#F5B82E"
            stroke="#FFF2B2"
            strokeWidth="7"
            strokeLinejoin="round"
          />
          <path d="M84 78 H48 C48 122 66 142 88 142" fill="none" stroke="#D99B16" strokeWidth="12" strokeLinecap="round" />
          <path d="M216 78 H252 C252 122 234 142 212 142" fill="none" stroke="#D99B16" strokeWidth="12" strokeLinecap="round" />
          <rect x="134" y="196" width="32" height="40" fill="#D99B16" />
          <rect x="92" y="232" width="116" height="26" rx="8" fill="#4BA3E3" stroke="#BAE6FD" strokeWidth="5" />
          <polygon points="150,86 160,114 188,114 166,130 174,156 150,140 126,156 134,130 112,114 140,114" fill="#191C24" />
        </g>
      )}
    </svg>
  )
}

function makeScrambledRotations() {
  const rots = Array.from({ length: 9 }, () => (Math.floor(Math.random() * 3) + 1) * 90)
  // Allow 1 tile to already start aligned so it feels approachable
  rots[Math.floor(Math.random() * 9)] = 0
  return rots
}

function cpuStepIntervalMs(difficulty) {
  if (difficulty === 'easy') return 1450 + Math.random() * 450
  if (difficulty === 'hard') return 680 + Math.random() * 240
  return 980 + Math.random() * 340
}

export default function PictureRotate({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const [artwork] = useState(
    () => ARTWORKS[Math.floor(Math.random() * ARTWORKS.length)],
  )
  const [humanIdx, setHumanIdx] = useState(0)
  const [phase, setPhase] = useState(
    humans.length === 0 ? 'cpuOnly' : humans.length === 1 ? 'running' : 'ready',
  ) // ready | running | solved | cpuOnly | done
  const [rotations, setRotations] = useState(() => makeScrambledRotations())
  const [elapsedMs, setElapsedMs] = useState(0)
  const [cpuProgress, setCpuProgress] = useState(() =>
    Object.fromEntries(
      players
        .filter((p) => p.type === 'cpu')
        .map((p) => [p.id, { aligned: 1, finishMs: null }]),
    ),
  )
  const [humanResults, setHumanResults] = useState({})

  const startRef = useRef(0)
  const humanResultsRef = useRef(humanResults)
  const cpuProgressRef = useRef(cpuProgress)

  useEffect(() => {
    humanResultsRef.current = humanResults
  }, [humanResults])

  useEffect(() => {
    cpuProgressRef.current = cpuProgress
  }, [cpuProgress])

  const activeHuman = humans[humanIdx]
  const alignedCount = rotations.filter((r) => r % 360 === 0).length

  const finalize = useCallback(
    (finalHumans) => {
      const ranked = players
        .map((p) => {
          if (p.type === 'human') {
            const entry = finalHumans[p.id] || { aligned: 0, ms: MAX_TIME_MS }
            return {
              playerId: p.id,
              scoreValue: entry.aligned * 40000 - entry.ms,
              scoreLabel:
                entry.aligned === 9
                  ? `${(entry.ms / 1000).toFixed(1)}s`
                  : `${entry.aligned}/9`,
            }
          }
          const c = cpuProgressRef.current[p.id] || { aligned: 5, finishMs: null }
          const estMs =
            c.finishMs ??
            Math.round(
              cpuStepIntervalMs(p.difficulty) * (9 - Math.min(8, c.aligned)) +
                elapsedMs,
            )
          const solved = estMs <= MAX_TIME_MS
          const finalAligned = solved ? 9 : Math.min(8, c.aligned + 1)
          const finalMs = Math.min(MAX_TIME_MS, estMs)
          return {
            playerId: p.id,
            scoreValue: finalAligned * 40000 - finalMs,
            scoreLabel:
              finalAligned === 9
                ? `${(finalMs / 1000).toFixed(1)}s`
                : `${finalAligned}/9`,
          }
        })
        .sort((a, b) => b.scoreValue - a.scoreValue)

      onFinish(ranked)
    },
    [players, elapsedMs, onFinish],
  )

  useEffect(() => {
    if (phase !== 'cpuOnly') return undefined
    const t = setTimeout(() => finalize({}), 1100)
    return () => clearTimeout(t)
  }, [phase, finalize])

  // Live clock + real-time CPU tile progress ticker
  useEffect(() => {
    if (phase !== 'running') return undefined
    startRef.current = performance.now()

    const timer = setInterval(() => {
      const el = performance.now() - startRef.current
      setElapsedMs(el)
      if (el >= MAX_TIME_MS) {
        clearInterval(timer)
        const nextHumans = {
          ...humanResultsRef.current,
          [activeHuman.id]: { aligned: alignedCount, ms: MAX_TIME_MS },
        }
        setHumanResults(nextHumans)
        if (humanIdx + 1 < humans.length) {
          setHumanIdx((i) => i + 1)
          setRotations(makeScrambledRotations())
          setElapsedMs(0)
          setPhase('ready')
        } else {
          setPhase('done')
          finalize(nextHumans)
        }
      }
    }, 100)

    const cpuTimers = players
      .filter((p) => p.type === 'cpu')
      .map((cpu) =>
        setInterval(() => {
          setCpuProgress((prev) => {
            const curr = prev[cpu.id] || { aligned: 1, finishMs: null }
            if (curr.aligned >= 9) return prev
            const nextAligned = curr.aligned + 1
            const nextFinish =
              nextAligned >= 9
                ? Math.round(performance.now() - startRef.current)
                : null
            return {
              ...prev,
              [cpu.id]: { aligned: nextAligned, finishMs: nextFinish },
            }
          })
        }, cpuStepIntervalMs(cpu.difficulty)),
      )

    return () => {
      clearInterval(timer)
      cpuTimers.forEach((id) => clearInterval(id))
    }
  }, [phase, activeHuman, alignedCount, humanIdx, humans.length, players, finalize])

  const rotateTile = useCallback(
    (idx) => {
      if (phase !== 'running' || !activeHuman) return
      diceTick(idx)
      setRotations((prev) => {
        const next = [...prev]
        next[idx] = next[idx] + 90

        const nowAligned = next.every((r) => r % 360 === 0)
        if (nowAligned) {
          const ms = Math.max(400, Math.round(performance.now() - startRef.current))
          coinGain()
          setPhase('solved')
          const nextHumans = {
            ...humanResultsRef.current,
            [activeHuman.id]: { aligned: 9, ms },
          }
          setHumanResults(nextHumans)

          setTimeout(() => {
            if (humanIdx + 1 < humans.length) {
              setHumanIdx((i) => i + 1)
              setRotations(makeScrambledRotations())
              setElapsedMs(0)
              setPhase('ready')
            } else {
              setPhase('done')
              finalize(nextHumans)
            }
          }, 720)
        }
        return next
      })
    },
    [phase, activeHuman, humanIdx, humans.length, finalize],
  )

  useEffect(() => {
    if (phase !== 'running') return undefined
    function onKeyDown(e) {
      const n = Number(e.key)
      if (n >= 1 && n <= 9) {
        rotateTile(n - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, rotateTile])

  const cpus = players.filter((p) => p.type === 'cpu')

  if (phase === 'cpuOnly') {
    return (
      <div className="mg-stage">
        <p className="mg-instruction">CPUs are rotating the {artwork.name} puzzle...</p>
      </div>
    )
  }

  return (
    <div className="mg-stage">
      <div className="charge-header">
        {activeHuman && (
          <div className="mg-turn-banner">
            <span
              className="player-dot"
              style={{ backgroundColor: activeHuman.color }}
            />
            <span>{activeHuman.name}</span>
            <span className="mg-step-pill tabular">{alignedCount}/9</span>
          </div>
        )}
        <span className="charge-timer tabular">
          {(elapsedMs / 1000).toFixed(1)}s
        </span>
      </div>

      {phase === 'ready' ? (
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={() => setPhase('running')}
        >
          Start {activeHuman?.name}&apos;s Puzzle
        </button>
      ) : (
        <div
          className={`pic-rotate-grid ${phase === 'solved' ? 'is-solved' : ''}`}
          role="group"
          aria-label="Picture Rotate 3 by 3 puzzle"
        >
          {rotations.map((deg, idx) => {
            const row = Math.floor(idx / 3)
            const col = idx % 3
            const aligned = deg % 360 === 0
            return (
              <button
                key={idx}
                type="button"
                className={`pic-tile-btn ${aligned ? 'is-aligned' : ''}`}
                disabled={phase !== 'running'}
                onPointerDown={(e) => {
                  e.preventDefault()
                  rotateTile(idx)
                }}
              >
                <div
                  className="pic-tile-rotator"
                  style={{ transform: `rotate(${deg}deg)` }}
                >
                  <ArtworkSlice artworkId={artwork.id} row={row} col={col} />
                </div>
                <span className="pic-tile-key tabular">{idx + 1}</span>
              </button>
            )
          })}
        </div>
      )}

      {cpus.length > 0 && (
        <div className="cpu-live-strip" aria-label="Live CPU progress">
          {cpus.map((cpu) => {
            const prog = cpuProgress[cpu.id]?.aligned ?? 1
            return (
              <div key={cpu.id} className="cpu-live-pill">
                <span
                  className="player-dot"
                  style={{ backgroundColor: cpu.color }}
                />
                <span>{cpu.name}</span>
                <strong className="tabular">{prog}/9</strong>
              </div>
            )
          })}
        </div>
      )}

      <p className="mg-hint">
        Tap tiles (or press 1–9) to rotate 90° clockwise until {artwork.name} aligns!
      </p>
    </div>
  )
}
