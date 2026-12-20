import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose } from '../engine/sound'

const DURATION_MS = 10000

function cpuHitIntervalMs(difficulty) {
  if (difficulty === 'easy') return 1350 + Math.random() * 480
  if (difficulty === 'hard') return 640 + Math.random() * 240
  return 900 + Math.random() * 340
}

function generateBoardPop() {
  const cells = Array.from({ length: 9 }, () => null)
  const targetIdx = Math.floor(Math.random() * 9)
  cells[targetIdx] = 'target'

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
  const cpus = useMemo(() => players.filter((p) => p.type === 'cpu'), [players])

  const [humanIdx, setHumanIdx] = useState(0)
  const [phase, setPhase] = useState(
    humans.length === 0 ? 'cpuOnly' : humans.length === 1 ? 'running' : 'ready',
  )
  const [timeLeftMs, setTimeLeftMs] = useState(DURATION_MS)
  const [cells, setCells] = useState(() => generateBoardPop())
  const [cellPops, setCellPops] = useState({})
  const [score, setScore] = useState(0)
  const [scoresMap, setScoresMap] = useState({})
  const [cpuScores, setCpuScores] = useState(() =>
    Object.fromEntries(cpus.map((p) => [p.id, 0])),
  )

  const scoreRef = useRef(0)
  const scoresMapRef = useRef(scoresMap)
  const cpuScoresRef = useRef(cpuScores)

  useEffect(() => {
    scoreRef.current = score
  }, [score])
  useEffect(() => {
    scoresMapRef.current = scoresMap
  }, [scoresMap])
  useEffect(() => {
    cpuScoresRef.current = cpuScores
  }, [cpuScores])

  const activeHuman = humans[humanIdx]

  const finalize = useCallback(
    (finalHumans) => {
      const ranked = players
        .map((p) => {
          const pts =
            p.type === 'human'
              ? finalHumans[p.id] ?? 0
              : cpuScoresRef.current[p.id] ||
                (p.difficulty === 'hard'
                  ? 12
                  : p.difficulty === 'easy'
                    ? 6
                    : 9)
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

    const cpuTimers =
      humanIdx === 0
        ? cpus.map((cpu) =>
            setInterval(() => {
              setCpuScores((prev) => ({
                ...prev,
                [cpu.id]: (prev[cpu.id] || 0) + 1,
              }))
            }, cpuHitIntervalMs(cpu.difficulty)),
          )
        : []

    return () => {
      clearInterval(timer)
      clearInterval(spawner)
      cpuTimers.forEach((id) => clearInterval(id))
    }
  }, [phase, activeHuman, humanIdx, humans.length, cpus, finalize])

  const handleCellHit = useCallback(
    (idx) => {
      if (phase !== 'running') return
      const kind = cells[idx]
      if (!kind) return
      if (kind === 'target') {
        coinGain()
        setScore((s) => s + 1)
        setCellPops((prev) => ({ ...prev, [idx]: { text: '+1', kind: 'good' } }))
      } else {
        coinLose()
        setScore((s) => Math.max(0, s - 1))
        setCellPops((prev) => ({ ...prev, [idx]: { text: '-1', kind: 'bad' } }))
      }
      setTimeout(() => {
        setCellPops((prev) => {
          const next = { ...prev }
          delete next[idx]
          return next
        })
      }, 420)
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
        <p className="mg-instruction">CPUs are popping targets...</p>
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
          {cells.map((kind, idx) => {
            const pop = cellPops[idx]
            return (
              <button
                key={idx}
                type="button"
                className={`bevel-tile target-cell ${kind === 'target' ? 'target-cell--good' : ''} ${kind === 'bomb' ? 'target-cell--bomb' : ''}`}
                disabled={phase !== 'running'}
                onPointerDown={(e) => {
                  e.preventDefault()
                  handleCellHit(idx)
                }}
              >
                <span className="target-cell-glyph">
                  {kind === 'target' ? '+1' : kind === 'bomb' ? '×' : idx + 1}
                </span>
                {pop && (
                  <span
                    className={`mg-pop-float mg-pop-float--${pop.kind} tabular`}
                  >
                    {pop.text}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      {cpus.length > 0 && (
        <div className="cpu-live-strip" aria-label="Live CPU scores">
          {cpus.map((cpu) => (
            <div key={cpu.id} className="cpu-live-pill">
              <span
                className="player-dot"
                style={{ backgroundColor: cpu.color }}
              />
              <span>{cpu.name}</span>
              <strong className="tabular">{cpuScores[cpu.id] || 0}</strong>
            </div>
          ))}
        </div>
      )}

      <p className="mg-hint">
        Tap raised green targets (+1) and dodge red bombs (-1). Keys 1–9 work on Mac!
      </p>
    </div>
  )
}
