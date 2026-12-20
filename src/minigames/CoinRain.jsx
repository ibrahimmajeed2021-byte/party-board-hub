import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose } from '../engine/sound'

const DURATION_MS = 10000

function cpuCatchIntervalMs(difficulty) {
  if (difficulty === 'easy') return 1400 + Math.random() * 550
  if (difficulty === 'hard') return 700 + Math.random() * 260
  return 980 + Math.random() * 380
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
  const [drops, setDrops] = useState([])
  const [activeLane, setActiveLane] = useState(1)
  const [pops, setPops] = useState([]) // [{ id, lane, text, kind }]
  const [bombShake, setBombShake] = useState(false)
  const [score, setScore] = useState(0)
  const [scoresMap, setScoresMap] = useState({})
  const [cpuScores, setCpuScores] = useState(() =>
    Object.fromEntries(
      players.filter((p) => p.type === 'cpu').map((p) => [p.id, 0]),
    ),
  )

  const dropIdRef = useRef(1)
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
  const cpus = useMemo(() => players.filter((p) => p.type === 'cpu'), [players])

  const spawnPop = useCallback((lane, text, kind) => {
    const id = dropIdRef.current
    dropIdRef.current += 1
    setPops((prev) => [...prev, { id, lane, text, kind }])
    setTimeout(() => {
      setPops((prev) => prev.filter((p) => p.id !== id))
    }, 650)
  }, [])

  const finalize = useCallback(
    (finalHumans) => {
      const ranked = players
        .map((p) => {
          const pts =
            p.type === 'human'
              ? finalHumans[p.id] ?? 0
              : cpuScoresRef.current[p.id] ||
                (p.difficulty === 'hard'
                  ? 11
                  : p.difficulty === 'easy'
                    ? 5
                    : 8)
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
    const t = setTimeout(() => finalize({}), 900)
    return () => clearTimeout(t)
  }, [phase, finalize])

  useEffect(() => {
    if (phase !== 'running') return undefined
    const start = performance.now()

    const tick = setInterval(() => {
      const rem = Math.max(0, DURATION_MS - (performance.now() - start))
      setTimeLeftMs(rem)
      const isSurge = rem <= 3000
      const fallStep = isSurge ? 6.1 : 4.4
      setDrops((prev) =>
        prev
          .map((d) => ({ ...d, y: d.y + fallStep }))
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
      const roll = Math.random()
      const kind = roll < 0.24 ? 'bomb' : roll < 0.42 ? 'starCoin' : 'coin'
      const id = dropIdRef.current
      dropIdRef.current += 1
      setDrops((prev) => [...prev, { id, lane, y: 0, kind }])
    }, 400)

    // Live CPU catches during the first human's run
    const cpuTimers =
      humanIdx === 0
        ? cpus.map((cpu) =>
            setInterval(() => {
              setCpuScores((prev) => ({
                ...prev,
                [cpu.id]: (prev[cpu.id] || 0) + 1,
              }))
            }, cpuCatchIntervalMs(cpu.difficulty)),
          )
        : []

    return () => {
      clearInterval(tick)
      clearInterval(spawner)
      cpuTimers.forEach((id) => clearInterval(id))
    }
  }, [phase, activeHuman, humanIdx, humans.length, cpus, finalize])

  const catchInLane = useCallback(
    (laneIdx) => {
      if (phase !== 'running') return
      setActiveLane(laneIdx)
      setDrops((prev) => {
        const candidates = prev
          .filter((d) => d.lane === laneIdx && d.y >= 44 && d.y <= 100)
          .sort((a, b) => b.y - a.y)
        if (candidates.length === 0) return prev
        const hit = candidates[0]
        if (hit.kind === 'coin') {
          coinGain()
          setScore((s) => s + 1)
          spawnPop(laneIdx, '+1', 'good')
        } else if (hit.kind === 'starCoin') {
          coinGain()
          setScore((s) => s + 2)
          spawnPop(laneIdx, '+2 ★', 'good')
        } else {
          coinLose()
          setScore((s) => Math.max(0, s - 1))
          spawnPop(laneIdx, '-1', 'bad')
          setBombShake(true)
          setTimeout(() => setBombShake(false), 260)
        }
        return prev.filter((d) => d.id !== hit.id)
      })
    },
    [phase, spawnPop],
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
        <p className="mg-instruction">CPUs are catching falling gold coins...</p>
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

      {phase === 'running' && timeLeftMs <= 3000 && (
        <span className="surge-banner">FINAL 3s SURGE!</span>
      )}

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
        <div className={`coinrain-stage-3d ${bombShake ? 'is-bomb-shake' : ''}`}>
          <div className="coinrain-board coinrain-board--3d">
            {[0, 1, 2, 3].map((laneIdx) => {
              const laneDrops = drops.filter((d) => d.lane === laneIdx)
              const lanePops = pops.filter((p) => p.lane === laneIdx)
              return (
                <button
                  key={laneIdx}
                  type="button"
                  className={`coinrain-lane ${activeLane === laneIdx ? 'is-selected' : ''}`}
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
                      {d.kind === 'coin' ? (
                        <span className="coin-disc-3d" aria-hidden="true" />
                      ) : d.kind === 'starCoin' ? (
                        <span className="coin-disc-3d coin-disc-3d--star" aria-hidden="true">
                          ★
                        </span>
                      ) : (
                        <span className="bomb-orb-3d" aria-hidden="true">
                          ×
                        </span>
                      )}
                    </span>
                  ))}
                  {lanePops.map((pop) => (
                    <span
                      key={pop.id}
                      className={`mg-pop-float mg-pop-float--${pop.kind} tabular`}
                    >
                      {pop.text}
                    </span>
                  ))}
                  <span className="coinrain-key tabular">{laneIdx + 1}</span>
                </button>
              )
            })}

            {/* Sliding tactile 3D catcher bar */}
            <div
              className="coinrain-catcher"
              style={{ transform: `translateX(${activeLane * 100}%)` }}
              aria-hidden="true"
            >
              <div className="coinrain-catcher-bar" />
            </div>
          </div>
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
        Tap a lane (or press 1–4) to slide your catcher bar for spinning gold coins. Dodge red bombs!
      </p>
    </div>
  )
}
