import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CoinIcon } from '../components/Icons'
import { coinGain, coinLose } from '../engine/sound'

const DURATION_MS = 10000

function simulateCpuCoinRain(difficulty) {
  if (difficulty === 'easy') return 4 + Math.floor(Math.random() * 4)
  if (difficulty === 'hard') return 10 + Math.floor(Math.random() * 5)
  return 7 + Math.floor(Math.random() * 5)
}

export default function CoinRain({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const [humanIdx, setHumanIdx] = useState(0)
  const [phase, setPhase] = useState(
    humans.length === 0 ? 'cpuOnly' : humans.length === 1 ? 'running' : 'ready',
  )
  const [timeLeftMs, setTimeLeftMs] = useState(DURATION_MS)
  const [drops, setDrops] = useState([]) // [{ id, lane, y, kind: 'coin' | 'bomb' }]
  const [score, setScore] = useState(0)
  const [scoresMap, setScoresMap] = useState({})

  const dropIdRef = useRef(1)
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
              : simulateCpuCoinRain(p.difficulty)
          return {
            playerId: p.id,
            scoreValue: pts,
            scoreLabel: `${pts} caught`,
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

    const tick = setInterval(() => {
      const rem = Math.max(0, DURATION_MS - (performance.now() - start))
      setTimeLeftMs(rem)
      setDrops((prev) =>
        prev
          .map((d) => ({ ...d, y: d.y + 4.4 }))
          .filter((d) => d.y <= 102),
      )

      if (rem <= 0) {
        clearInterval(tick)
        const nextMap = {
          ...scoresMapRef.current,
          [activeHuman.id]: scoreRef.current,
        }
        setScoresMap(nextMap)
        if (humanIdx + 1 < humans.length) {
          setHumanIdx((i) => i + 1)
          setScore(0)
          setDrops([])
          setTimeLeftMs(DURATION_MS)
          setPhase('ready')
        } else {
          setPhase('done')
          setTimeout(() => finalize(nextMap), 350)
        }
      }
    }, 60)

    const spawner = setInterval(() => {
      const lane = Math.floor(Math.random() * 4)
      const kind = Math.random() < 0.25 ? 'bomb' : 'coin'
      const id = dropIdRef.current
      dropIdRef.current += 1
      setDrops((prev) => [...prev, { id, lane, y: 0, kind }])
    }, 440)

    return () => {
      clearInterval(tick)
      clearInterval(spawner)
    }
  }, [phase, activeHuman, humanIdx, humans.length, finalize])

  const catchInLane = useCallback(
    (laneIdx) => {
      if (phase !== 'running') return
      setDrops((prev) => {
        const candidates = prev
          .filter((d) => d.lane === laneIdx && d.y >= 46 && d.y <= 100)
          .sort((a, b) => b.y - a.y)
        if (candidates.length === 0) return prev
        const hit = candidates[0]
        if (hit.kind === 'coin') {
          coinGain()
          setScore((s) => s + 1)
        } else {
          coinLose()
          setScore((s) => Math.max(0, s - 1))
        }
        return prev.filter((d) => d.id !== hit.id)
      })
    },
    [phase],
  )

  useEffect(() => {
    function onKeyDown(e) {
      if (phase !== 'running') return
      const lane = Number(e.key) - 1
      if (lane >= 0 && lane <= 3) {
        catchInLane(lane)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, catchInLane])

  if (phase === 'cpuOnly') {
    return (
      <div className="mg-stage">
        <p className="mg-instruction">Simulating CPU coin catches...</p>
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
            <span className="mg-step-pill tabular">{score} caught</span>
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
            setDrops([])
            setPhase('running')
          }}
        >
          Start {activeHuman?.name}&apos;s Catch
        </button>
      ) : (
        <div className="coinrain-board">
          {[0, 1, 2, 3].map((laneIdx) => {
            const laneDrops = drops.filter((d) => d.lane === laneIdx)
            return (
              <button
                key={laneIdx}
                type="button"
                className="coinrain-lane"
                disabled={phase !== 'running'}
                onPointerDown={(e) => {
                  e.preventDefault()
                  catchInLane(laneIdx)
                }}
              >
                <div className="coinrain-zone" />
                {laneDrops.map((d) => (
                  <span
                    key={d.id}
                    className={`coinrain-drop coinrain-drop--${d.kind}`}
                    style={{ top: `${d.y}%` }}
                  >
                    {d.kind === 'coin' ? <CoinIcon size={20} /> : '×'}
                  </span>
                ))}
                <span className="coinrain-key tabular">{laneIdx + 1}</span>
              </button>
            )
          })}
        </div>
      )}

      <p className="mg-hint">
        Tap a lane (or press 1–4) when gold coins enter the catch zone. Dodge red bombs!
      </p>
    </div>
  )
}
