import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose } from '../engine/sound'

const DURATION_MS = 10000

function simulateCpuTargetPop(difficulty) {
  if (difficulty === 'easy') return 5 + Math.floor(Math.random() * 4)
  if (difficulty === 'hard') return 11 + Math.floor(Math.random() * 6)
  return 8 + Math.floor(Math.random() * 5)
}

function generateBoardPop() {
  const cells = Array.from({ length: 9 }, () => null)
  const targetIdx = Math.floor(Math.random() * 9)
  cells[targetIdx] = 'target'

  // 55% chance to also spawn a red bomb on a different cell
  if (Math.random() < 0.55) {
    let bombIdx = Math.floor(Math.random() * 9)
    if (bombIdx === targetIdx) bombIdx = (targetIdx + 1) % 9
    cells[bombIdx] = 'bomb'
  }
  return cells
}

export default function TargetPop({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const [humanIdx, setHumanIdx] = useState(0)
  const [phase, setPhase] = useState(
    humans.length === 0 ? 'cpuOnly' : humans.length === 1 ? 'running' : 'ready',
  )
  const [timeLeftMs, setTimeLeftMs] = useState(DURATION_MS)
  const [cells, setCells] = useState(() => generateBoardPop())
  const [score, setScore] = useState(0)
  const [scoresMap, setScoresMap] = useState({})

  const scoreRef = useRef(0)
  const scoresMapRef = useRef(scoresMap)
  useEffect(() => {
    scoreRef.current = score
  }, [score])
  useEffect(() => {
    scoresMapRef.current = scoresMap
  }, [scoresMap])

  const activeHuman = humans[humanIdx]

  const finalize = useCallback(
    (finalHumans) => {
      const ranked = players
        .map((p) => {
          const pts =
            p.type === 'human'
              ? finalHumans[p.id] ?? 0
              : simulateCpuTargetPop(p.difficulty)
          return {
            playerId: p.id,
            scoreValue: pts,
            scoreLabel: `${pts} pts`,
          }
        })
        .sort((a, b) => b.scoreValue - a.scoreValue)
      onFinish(ranked)
    },
    [players, onFinish],
  )

  useEffect(() => {
    if (phase !== 'cpuOnly') return undefined
    const t = setTimeout(() => finalize({}), 850)
    return () => clearTimeout(t)
  }, [phase, finalize])

  useEffect(() => {
    if (phase !== 'running') return undefined
    const start = performance.now()

    const timer = setInterval(() => {
      const rem = Math.max(0, DURATION_MS - (performance.now() - start))
      setTimeLeftMs(rem)
      if (rem <= 0) {
        clearInterval(timer)
        const nextMap = {
          ...scoresMapRef.current,
          [activeHuman.id]: scoreRef.current,
        }
        setScoresMap(nextMap)
        if (humanIdx + 1 < humans.length) {
          setHumanIdx((i) => i + 1)
          setScore(0)
          setTimeLeftMs(DURATION_MS)
          setPhase('ready')
        } else {
          setPhase('done')
          setTimeout(() => finalize(nextMap), 350)
        }
      }
    }, 80)

    const spawner = setInterval(() => {
      setCells(generateBoardPop())
    }, 640)

    return () => {
      clearInterval(timer)
      clearInterval(spawner)
    }
  }, [phase, activeHuman, humanIdx, humans.length, finalize])

  const handleCellHit = useCallback(
    (idx) => {
      if (phase !== 'running') return
      const kind = cells[idx]
      if (!kind) return
      if (kind === 'target') {
        coinGain()
        setScore((s) => s + 1)
      } else {
        coinLose()
        setScore((s) => Math.max(0, s - 1))
      }
      setCells((prev) => {
        const next = [...prev]
        next[idx] = null
        return next
      })
    },
    [phase, cells],
  )

  useEffect(() => {
    function onKeyDown(e) {
      if (phase !== 'running') return
      const num = Number(e.key)
      if (num >= 1 && num <= 9) {
        handleCellHit(num - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, handleCellHit])

  if (phase === 'cpuOnly') {
    return (
      <div className="mg-stage">
        <p className="mg-instruction">Simulating CPU target scores...</p>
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
            <span className="mg-step-pill tabular">{score} pts</span>
          </div>
        )}
        <span className="charge-timer tabular">
          {(timeLeftMs / 1000).toFixed(1)}s
        </span>
      </div>

      {phase === 'ready' ? (
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={() => {
            setScore(0)
            setCells(generateBoardPop())
            setPhase('running')
          }}
        >
          Start {activeHuman?.name}&apos;s Round
        </button>
      ) : (
        <div className="memory-grid" role="group" aria-label="Target Pop grid">
          {cells.map((kind, idx) => (
            <button
              key={idx}
              type="button"
              className={`memory-cell target-cell ${kind === 'target' ? 'target-cell--good' : ''} ${kind === 'bomb' ? 'target-cell--bomb' : ''}`}
              disabled={phase !== 'running'}
              onPointerDown={(e) => {
                e.preventDefault()
                handleCellHit(idx)
              }}
            >
              <span className="target-cell-glyph">
                {kind === 'target' ? '+1' : kind === 'bomb' ? '×' : idx + 1}
              </span>
            </button>
          ))}
        </div>
      )}

      <p className="mg-hint">
        Tap green (+1) and dodge red bombs (-1). Keys 1–9 work on Mac!
      </p>
    </div>
  )
}
